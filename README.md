# Makale Sesli Özet

İngilizce bir makaleden kendi Claude hesabınla Türkçe sınav anlatımı hazırlayabilir veya Türkçe notlarını çevrimdışı dinleyebilirsin. Uygulama statiktir. Üyelik, sunucu tarafı işlem, uygulamaya ait API anahtarı ve npm bağımlılığı yoktur.

**Yalnız kişisel çalışma için; makale metnini ve üretilen anlatımı yeniden yayımlama.**

## İlk deneme

1. **Örnek makale** ile kurgusal harita deneyini yükle. Gerçek bir araştırmayı aktarmıyor.
2. Ön hazırlıkta süreleri, terimleri ve şekilleri incele. **Düzenle** altında istemediğin bölümlerin seçimini kaldır. Kaynakça ve devamı atlanır. Ek başlığıyla başlayan içerik yeniden seçilebilir.
3. **Claude ile özetle** seçeneğini aç. **Örnek yanıtı yükle** ve **Yanıtı doğrula** ile hesap kullanmadan anlatımı dene. Örnek yanıt tüm örnek makale için hazırlanmıştır.
4. **Oynat** ile başla. Hız ve ses değişikliği sonraki konuşma parçasında uygulanır. Anlatımın altında sınav noktalarını, kavramları ve seçili hıza göre bölüm sürelerini bulabilirsin. Markdown dosyası, pano ve yazdırma seçenekleri aynı çalışma içeriğini verir.

## Kendi metninle çalışma

Metni yapıştırabilir veya PDF, Word (`.docx`), UTF-8 `.txt` ya da `.md` dosyası seçebilirsin. Tarayıcı dosyayı cihazında okur. Taranmış görüntüler için metin tanıma yapılmaz. Parolalı PDF için parolasız bir kopya, eski `.doc` için `.docx` gerekir.

Dosya sınırı 20 MB’tır. Word belgesinin açılmış ana XML içeriği de en fazla 20 MB olabilir. PDF’in ilk 60 sayfası okunur. Dosyadan aktarılan metin 200.000 karakterle sınırlıdır. Atlanan sayfalar ve kısaltma ekranda bildirilir.

PDF.js 4.10.38 ([Apache-2.0 lisansı](docs/lib/vendor/pdfjs-LICENSE)) ilk PDF açılışında yüklenir. İlk kullanımda çevrimiçi ol. Tarayıcı iki modülü de önbelleğe aldıktan sonra PDF’leri çevrimdışı açabilirsin.

**Ön hazırlık** satır sonu tirelerini, bitişik harfleri, sayfa numaralarını, en az üç kez tekrarlanan kısa satırları ve satır kırılmalarını temizler. PDF’te sayfa numarası ve tekrarlı üst/alt bilgi yalnızca en az altı satırlı sayfaların ilk ve son ikişer satırında aranır.

- **Claude’suz dinle** seçili bölümleri olduğu gibi okur. Bu yol çeviri veya otomatik özet üretmez.
- **Claude ile özetle** altında süreyi ve düzeyi seç. Beş dakika için yaklaşık 700, sekiz dakika için yaklaşık 1.100 sözcük hedeflenir. İstemi gözden geçirmek için panoya kopyalayabilirsin.
- **Claude’da aç** kısa istemi adresin sorgu alanıyla gönderir. Bu adres tarayıcı geçmişinde kalabilir. Uzun istem panoya kopyalanır ve boş bir Claude sayfası açılır. Oraya kendin yapıştır. Pano engellenirse uygulamadaki seçilebilir metni kullan. Hesabının kullanım koşulları ve limitleri geçerlidir.
- Birden çok parça varsa her biri için ayrı istem ve yanıt kullan. Parçayı seç, yanıtını yapıştır ve doğrula. Aynı parçaya tekrar yanıt girersen eskisi değişir. Tümü tamamlanınca anlatım parça sırasına göre birleştirilir. Bölüm, süre veya düzey değişikliği taslak parçaları sıfırlar.
- Yanıt doğrulaması JSON yapısını, uzunluğu ve kısa alıntıların temizlenmiş kaynakta bulunmasını kontrol eder. Geçersiz öğeleri atar ve sayısını gösterir. Bir alıntının bulunması yorumun doğru olduğunu kanıtlamaz. Sınav için önemli bilgileri makaleyle karşılaştır.

## Gizlilik ve çevrimdışı kullanım

İlk çevrimiçi açılışta servis çalışanı uygulama dosyalarını önbelleğe alır. Kurulum tamamlandıktan sonra aynı adresi çevrimdışı açabilirsin. Claude için internet gerekir. Yalnızca paylaşma iznin olan içerikleri gönder. Uygulama kendiliğinden makale yüklemez, analitik kullanmaz ve yalnızca tarayıcının yerel olarak bildirdiği sesleri listeler.

Kaynak, istemler ve yanıtlar bellekte işlenir. **Bu cihazda sakla** açıkken son doğrulanmış anlatım, sınav noktaları, sözlük, hız ve ses adı bu siteye ait localStorage alanında tutulur. Doğrudan okunan kaynak veya alıntı listesi saklanmaz. Ortak bilgisayarda saklamayı kapalı bırak. **Verilerimi sil** uygulamanın yerel kaydını siler ve oturumu yeniler. İndirilen dosyalar, pano, tarayıcı geçmişi ve Claude konuşmaları ayrı yönetilir.

## Ses ve sınırlamalar

- Web Speech API ses dosyası vermez. **Uygulama ses dosyası üretmez.** Yerel Türkçe ses bulunmazsa metni okuyabilir veya indirebilirsin. İşletim sisteminin dil ve konuşma ayarlarından Türkçe sesi indirip sayfayı yeniden açmayı dene.
- Bilgisayarında ücretsiz çevrimdışı bir ses kaydı için anlatımı kopyala, işletim sisteminin metin okuma özelliğinde kurulu yerel Türkçe sesi seç. Sisteminde ses dosyasına dışa aktarma varsa onu kullan. Yoksa sistem sesini kaydedebilen yerleşik bir kaydedici varsa bildirimleri kapat, kaydı başlat, metni okut ve kaydı durdurup kaydet. Bu seçenekler her sistemde bulunmaz.
- Ekran kilidi veya arka plan kısıtları oynatmayı kesebilir. Uzun konuşmalar en fazla 220 karakterlik birimlere ayrılır. İlerleme tamamlanan birimlere dayanır. Okuma ve dinleme süreleri dakikada 200 ve 140 sözcük varsayar.
- Bölüm, terim, metin içi atıf ve kaynak sayısı kurallarla tahmin edilir. Sütunlu PDF, satıra taşan kaynaklar, tekrar eden gerçek içerik veya sıra dışı başlıklar hataya yol açabilir. Kaynakta gerekirse satırları düzeltip yeniden hazırla.

## Gerekli bilgiler

- Kullanıcıdan istenen: gerçek bir telefonda (Android Chrome ve iPhone Safari) Türkçe sesin bulunup bulunmadığını ve uzun bölümlerin kesilmeden okunduğunu deneyip bildirin; geliştirme ortamında yalnızca sahte ses motoruyla denendi.
- GitHub Pages yayın kaynağı ana dalın `docs/` dizinidir. Derleme gerekmez. ES modülleri ve servis çalışanı için HTTPS veya yerel geliştirmede localhost kullan. Dosyayı doğrudan açmak yeterli değildir.
- Test ortamı Node.js 22. `npm test` ile testleri, `for f in docs/*.js docs/lib/*.js tests/*.js; do node --check "$f" || exit 1; done` ile sözdizimini kontrol et.
- Saf metin işleme ve kuyruk kodu `docs/lib/`, DOM ve Web Speech bağlantıları `docs/app.js` içindedir. Uygulama dosyaları değiştikçe `docs/sw.js` önbellek sürümünü artır ve dosya listesini güncelle.
- Lisans MIT. Kurgusal örnek içerik çalışma akışını göstermek içindir.
