<p align="center">
  <a href="https://verify.atelance.com/tr/"><img src="site/og-verify-tr.jpg" width="820" alt="Atelance Verify: dosyan değişti mi? Altın çerçeveli, zümrüt yeşili mineli yuvarlak bir mühür. Çevresine bir SHA-256 değerinin haneleri işlenmiş."></a>
</p>

# Atelance Verify

**Dosyanın değişmediğini doğrula. İki sürüm arasındaki farkı gör. Commit’ten önce hangi dosyalara bakman gerektiğini öğren.**

[English](README.md)

Verify iki küçük araçtan oluşur. İkisi de yalnızca senin cihazında çalışır.

- **[Tarayıcı aracı](https://verify.atelance.com/tr/)** dosyanı yayıncının verdiği değerle kontrol eder ve iki sürümü satır satır karşılaştırır. Sonucu rapor olarak kaydedebilirsin. Türkçe, İngilizce, Almanca, Fransızca, İspanyolca, Çince ve Arapça kullanabilirsin.
- **[Komut satırı aracı](#komut-satırı)** bir Git deposunda nelerin değiştiğini ve commit’ten önce hangi dosyalara özellikle bakman gerektiğini gösterir. Raporunu Türkçe veya İngilizce yazar.

Hesap, dosya yükleme, izleme kodu ve yapay zekâ servisi yok. Ücretsizdir, kodu Apache 2.0 lisansıyla açıktır.

Tarayıcı aracı 2.0.0 · Komut satırı 0.3.0

## Tarayıcı aracı

[verify.atelance.com/tr](https://verify.atelance.com/tr/) adresini aç. Bir dosyayı, birkaç dosyayı veya bir klasörü sayfanın herhangi bir yerine bırak. Ya da bir örnekle başla:

[Eşleşen bir dosya](https://verify.atelance.com/tr/?example=verify) ·
[İki teklif](https://verify.atelance.com/tr/?example=compare) ·
[Bozuk bir JSON](https://verify.atelance.com/tr/?example=error) ·
[Üç dosyalı bir liste](https://verify.atelance.com/tr/?example=list) ·
[İki JSON siparişi](https://verify.atelance.com/tr/?example=fields) ·
[Git değişiklikleri](https://verify.atelance.com/tr/?example=git)

### İndirdiğin dosyayı doğrula

Yayıncının sayfasındaki değeri kopyala ve olduğu gibi yapıştır. Verify, türünü kendisi tanır ve bütün haneleri karşılaştırır.

<img src="examples/verify-tr.jpg" width="820" alt="Bir sonuç: Eşleşiyor. Altında dosyanın adı, türü, boyutu ve SHA-256 değeri, yanında mührü var.">

| Ne yapıştırabilirsin? | Örnek |
| --- | --- |
| Yalnızca haneler: büyük veya küçük harfle, boşluklu veya boşluksuz | `EEA2745E 2867A677 …` |
| `sha256sum`, `shasum` ve `b3sum` satırları | `eea2745e…  setup.exe` |
| BSD ve OpenSSL satırları | `SHA256 (setup.exe) = eea2745e…` |
| Etiketli değerler | `sha256:eea2745e…` |
| Subresource Integrity | `sha384-oqVuAf…` |
| `certutil`, `Get-FileHash` ve `gpg --print-md` çıktısı (MD5, SHA-1 veya SHA-2) | çıktının tamamı |
| Listenin tamamı, imzalı liste de olur | `SHA256SUMS`, `SHA256SUMS.asc` |
| Kontrol bağlantıları | [aşağıda](#kontrol-bağlantıları) |

Verify MD5, SHA-1, SHA-224, SHA-256, SHA-384, SHA-512, SHA3-256, SHA3-512, BLAKE2b ve BLAKE3 değerlerini tanır.

- **Değerin etiketi yoksa** uzunluğu birkaç türe uyabilir. 64 haneli bir değer SHA-256, SHA3-256 veya BLAKE3 olabilir. Verify hepsini dener ve eşleşen türün adını yazar.
- **Aynı dosya için farklı türlerde değerler yapıştırırsan** sonucu SHA-256 belirler. SHA-256 yoksa diğerlerinin en güçlüsü belirler.
- **MD5 ve SHA-1** kazara bozulmayı yakalar ama kasıtlı bir değişikliği kaçırabilir. Daha güçlü bir değer verilmediyse Verify bunu belirtir.
- **İmzalı listelerde** imza kontrol edilmez. Verify bunu da belirtir.
- **Yalnızca birkaç hane farklıysa** Verify bu haneleri işaretler. Değer büyük olasılıkla yanlış yazılmıştır, çünkü dosya farklı olsaydı neredeyse bütün haneler farklı olurdu.
- **“Beklenen …, gelen …” gibi bir hata mesajı yapıştırırsan** yalnızca beklenen değer sayılır. Hangisinin beklenen değer olduğu belli değilse Verify, değeri indirme sayfasından kopyalamanı ister.
- **Her dosya için bir satırı olan bir günlük yapıştırırsan** “MISMATCH” veya “BAD” yazan satırdaki değer sayılmaz. Alışılmadık biçimdeki bir günlük yine de yanlış okunabilir. Emin olmak için indirme sayfasındaki değeri kullan.

### Bir klasörün tamamını kontrol et

Klasörün tamamını `SHA256SUMS` listesiyle birlikte bırak. Her dosyanın sonucunu görürsün: eşleşiyor, eşleşmiyor, eksik veya listede yok. Klasörün tamamı yerine birkaç dosya bırakırsan Verify yalnızca onları kontrol eder ve listenin geri kalanının kontrol edilmediğini yazar.

Listede `docs/plan.pdf` gibi bir alt klasör yazıyorsa başka bir klasördeki `plan.pdf` onun yerine sayılmaz. Dosyanın aynısı başka bir yerdeyse eşleşir; sonuçta nerede olduğu ve listede nasıl geçtiği yazar.

Listen yoksa yalnızca klasörü bırak, listeyi Verify oluştursun. Dosyalarını ileride bu listeyle yeniden kontrol edebilirsin: Verify’la veya `sha256sum -c` komutuyla.

### Bir dosyayı ileride yeniden kontrol et

Dosyanın raporunu TXT veya JSON olarak kaydet. İleride dosyayı ve raporunu birlikte bırak. Verify, dosyanın rapor kaydedildikten sonra değişip değişmediğini söyler. Karşılaştırma raporu da iki dosyanın her biri için aynı işi görür.

Raporda dosyanın eşleşmediği yazıyorsa Verify, dosyanın olması gereken değerini esas alır. Yanlış dosya yine eşleşmez, doğru dosya eşleşir. Rapor kopyası eksik veya değiştirilmişse Verify bunu söyler ve tahminde bulunmaz.

Kasıtlı bir değişikliği de fark etmek istiyorsan raporu dosyadan ayrı bir yerde sakla. Yoksa dosyayı değiştiren kişi raporu da değiştirebilir.

### İki sürümü karşılaştır

Aynı türden iki dosya bırak veya iki metin yapıştır.

<img src="examples/compare-tr.jpg" width="820" alt="İki teklif arasında dört fark var. Her birinin sayfası ve satırı yazıyor. Bedel 8.000 TL artmış, teslim 7 gün ertelenmiş.">

- **PDF**: Metin, form alanları, yorumlar, bağlantılar ve ekler karşılaştırılır, sayfa ve yaklaşık satır gösterilir. Sütunlu sayfalar hem sütun sütun hem de satır boyunca okunur, hangisinde daha az fark çıkarsa o gösterilir. Görseller, sayfa düzeni ve imzalar karşılaştırılmaz.
- **Word**: Metin, tablolar, yorumlar, bağlantılar, dipnotlar, üst ve alt bilgiler paragraf paragraf karşılaştırılır. İzlenen değişiklikler kabul edilmiş sayılır. Görseller, biçimlendirme ve otomatik numaralar karşılaştırılmaz.
- **Excel**: Bütün sayfalardaki hücre değerleri, metin kutuları, yorumlar, bağlantılar, üst ve alt bilgiler karşılaştırılır. Başka bir sütuna geçen değer fark sayılır. Formüller, biçimlendirme, görseller ve grafikler karşılaştırılmaz.
- **PowerPoint**: Slaytlardaki metin, bağlantılar ve konuşmacı notları karşılaştırılır. Görseller, grafikler, yorumlar ve sayfa düzeni karşılaştırılmaz.
- **JSON**: Alan alan karşılaştırılır. Alanların sırası, boşluklar ve `a` yerine `\u0061` gibi kaçış kodları fark sayılmaz. Köşeli ayraç içindeki dizilerde ise sıra önemlidir.
- **Metin**: Satır satır karşılaştırılır, değişen sözcükler işaretlenir. Görünmeyen karakterler kod olarak yazılır. İki sözcük göze aynı görünüyorsa içlerindeki Yunan ve Kiril harfleri de kod olarak yazılır. Satır sonları farklıysa bu her satırda değil, bir kez yazılır. Metin Unicode değilse Verify, sitede seçtiğin dil için yaygın olan kodlamayı kullanır ve bunu belirtir.
- **Diğer dosyalar**: Bayt bayt karşılaştırılır. Farkların yeri bir haritada görünür. Kopyalardan biri yarıda kesilmişse veya sonuna bir şey eklenmişse Verify bunu da söyler.
- **İki klasör veya iki dosya grubu**: Eklenen, silinen ve değişen dosyalar listelenir. Bir dosyanın yalnızca adı veya yeri değişmişse Verify onu içeriğinden tanır ve iki yolunu da gösterir.

Verify `.docx`, `.xlsx` ve `.pptx` dosyalarını okur. Parolalı dosyaları ve `.doc`, `.xls` gibi eski biçimleri okuyamaz.

Tutar veya tarih değiştiyse Verify aradaki farkı da gösterir: `+8.000 TL`, `+7 gün`. Bunun için çevresindeki sözcüklerin ve para biriminin iki tarafta da aynı olması gerekir. Verify tahmin etmez: 03/04/2027 gibi iki türlü okunabilen bir tarih veya sayı iki farklı sonuç veriyorsa yalnızca iki değeri gösterir, fark hesaplamaz.

Bir paragrafın, tablo satırının veya JSON dizisindeki bir ögenin yalnızca yeri değiştiyse Verify bunu **Yeri değişti** diye gösterir, eski ve yeni yerini yazar.

**Farkları kopyala** düğmesi, bütün farkları sayfa veya satır numarasıyla birlikte metin olarak kopyalar. Bunu bir e-postaya yapıştırabilirsin. Bu metinde dosyalarından satırlar bulunur, kaydettiğin raporda bulunmaz.

### Git’teki değişiklikleri incele

Projende `git -c core.quotePath=false status --porcelain=v1 --no-renames --untracked-files=all` komutunu çalıştır ve çıktının tamamını **Git deposu** sekmesine yapıştır. [Komut satırı aracının](#komut-satırı) raporundaki önerilerin aynısını görürsün. Bu sekme, o aracın JSON raporlarını da açar.

### Mühür

Verify, her SHA-256 değerinin hanelerinden bir mühür çizer. Aynı dosyanın mührü hep aynıdır. Dosyada tek bir bayt değişirse mühür de değişir.

Mühür, kontrolün sonucunu da gösterir. Dosya eşleşirse iki yarısı birleşir, eşleşmezse ayrı kalır. Mührü SVG veya PNG olarak kaydedebilirsin.

Mühür bir resimdir. Elektronik imza veya elektronik mühür değildir. Verify, sonucu resme bakarak vermez, her zaman bütün haneleri karşılaştırır.

### Kontrol bağlantıları

Dosya yayımlıyorsan sayfana, içinde SHA-256 değeri olan bir Verify bağlantısı koyabilirsin. Ziyaretçi yalnızca dosyayı bırakır, değeri yapıştırması gerekmez.

```text
https://verify.atelance.com/tr/#sha256=<64 hane>&size=<bayt>&name=<dosya adı>
```

`size` ve `name` isteğe bağlıdır. Sonucun altındaki **Kontrol bağlantısını kopyala** düğmesi bağlantıyı senin için hazırlar. Tarayıcılar `#` işaretinden sonraki kısmı sunucuya göndermez. Bu yüzden site, bağlantının hangi dosyaya ait olduğunu bilmez.

Değeri, bağlantıyı hazırlayan kişi verir ve sayfa bunu belirtir. Bağlantıyı yayıncının kendi sayfasında bulmadıysan bu değere güvenme.

### Raporlar

Sonucu TXT veya JSON rapor olarak kaydedebilir, yazdırabilir veya PDF olarak saklayabilirsin. Kaydettiğin raporda şunlar bulunur:

- dosya ve klasör adları, boyutlar ve türler
- SHA-256 değerleri, senin verdiğin değerler, sonuç ve bulunan hatalar
- tarih ile satır, sayfa ve fark sayıları

Dosyaların metni, JSON alanlarının adları ve değerleri, arama kutusuna yazdıkların ve `+8.000 TL` gibi hesaplanan farklar hiçbir zaman bulunmaz. Raporu paylaşmadan önce dosya adlarını kontrol et.

| `schema_version` | Rapor |
| --- | --- |
| `verify-single-2` | Tek dosya. Bir değer verdiysen `verification` alanı da bulunur |
| `verify-list-1` | Birkaç dosya veya bir listeyle kontrol edilen dosyalar |
| `verify-pair-1` | İki sürüm |
| `verify-files-1`, `verify-folder-1` | İki dosya grubu, iki klasör |
| `1` | Git değişiklikleri. Değişikliklerin ve önerilerin alanları, komut satırındaki `--format json` çıktısıyla aynıdır |

Tarayıcı aracının raporlarında `version`, `language`, `created_at` ve `example` alanları da bulunur. Hazır örneklerde `example` değeri `true` olur. Aynı türde birkaç değer verdiysen ve hiçbiri eşleşmediyse `expected` alanında dosyanın değerine en yakın olan, `expected_any` alanında hepsi bulunur. Bu değerleri birkaç dosyada aradıysan hepsi bir arada `values` alanında yazar. `excluded` alanında, klasör kontrolünün dışarıda bıraktığı dosya ve klasörler bulunur.

### Gizlilik: Kendin kontrol et

Site yalnızca statik dosyalardan oluşur ve içinde dosyalarını gönderen hiçbir kod yoktur. Tarayıcın da [`site/_headers`](site/_headers) dosyasındaki kuralları uygular:

- `connect-src 'none'`, betiklerin örneğin fetch veya WebSocket ile veri bağlantısı kurmasını engeller. `form-action 'none'` form gönderimini engeller.
- `default-src 'none'` açıkça izin verilmeyen her şeyi engeller. Site yalnızca kendi betiklerine, stillerine, yazı tiplerine ve görsellerine izin verir. `require-trusted-types-for 'script'` metnin koda dönüşmesini önler.
- `Connection-Allowlist` gezinmeyi sitenin bağlantı verdiği birkaç sayfayla sınırlar. Başka cihazlarla doğrudan bağlantıyı (WebRTC) da engeller. Bu kuralı henüz her tarayıcı desteklemiyor.

Kontrol etmek için tarayıcının ağ panelini aç ve bir dosya bırak: Dosyanı gönderen hiçbir istek görmezsin. Ya da önce internet bağlantını kes: Verify, ilk ziyaretinden sonra internetsiz de çalışır.

Bu kurallar yalnızca sayfayı sınırlar. Tarayıcı eklentilerini ve cihazındaki diğer yazılımları sınırlamaz.

Verify’ı tarayıcının menüsünden uygulama olarak kurabilirsin. Bilgisayarda Chrome ve Edge bundan sonra ZIP, EXE, PDF, Word, Excel ve JSON gibi yaygın dosyaların “Birlikte aç” menüsünde Verify’ı da gösterir.

### Sınırlar

| | Sınır |
| --- | --- |
| SHA-256 ve diğer değerler | Sınır yok. 64 MiB’tan büyük dosyalar 2 MiB’lık parçalar hâlinde okunur, istediğin zaman durdurabilirsin |
| Tek seferde dosya sayısı | 10.000. `.git`, `node_modules` ve `.DS_Store` gibi dosyalar alınmaz |
| İki klasör | Toplam 10.000 dosya yolu ve 512 MiB |
| PDF | 64 MiB, 1.000 sayfa, 25 saniye. Taranmış sayfalarda sayılacak metin yoktur ve OCR yapılmaz |
| Word, Excel ve PowerPoint | 64 MiB. Bu sınır dosyanın açılmış hâli için de geçerlidir |
| JSON | 64 MiB ve 4.096 düzey. Yalnızca söz dizimi kontrol edilir, şema kontrol edilmez |
| Satır satır karşılaştırma | Sürüm başına 8 MiB metin ve 100.000 satır |
| Alan alan karşılaştırma | 200.000 değer ve 64 düzey. Daha büyükse satır satır karşılaştırılır |
| Çakışma işaretlerini arama | 64 MiB. Daha büyük metinlerin yalnızca satırları sayılır |
| Yapıştırılan metin | Sürüm başına 1 MiB |
| Git çıktısı | 8 MiB ve 10.000 dosya yolu |

Dosya bir sınırı aşarsa Verify bunu belirtir ve SHA-256 değerini yine hesaplar. Eksik bir toplamı hiçbir zaman tammış gibi göstermez.

Verify virüs taramaz. Dosyaları çalıştırmaz, ZIP gibi arşivlerin içine de bakmaz. Eşleşme, dosyanın değişmediğini gösterir. Güvenli olduğunu göstermez.

## Komut satırı

Bu aracı commit’ten önce çalıştır. Rapor, Git deponda nelerin değiştiğini gösterir. Önce özellikle bakman gerekenler gelir: çakışmalar, silinen testler, gizli bilgi içerebilecek dosyalar, değişen bağımlılıklar ve hiçbir test değişmediği hâlde değişen kod. En çok da bir yapay zekâ aracı aynı anda birçok dosyayı değiştirdiğinde işe yarar.

[Python 3.10](https://www.python.org/downloads/) ve [Git 2.20](https://git-scm.com/downloads) veya daha yeni sürümleri yeterlidir, başka paket gerekmez. [ZIP dosyasını indir](https://github.com/atelanceofficial/atelance-verify/archive/refs/heads/main.zip) ve aç veya bu depoyu klonla. Çıkan klasörde bir terminal başlat ve şu komutu çalıştır:

```sh
python -m atelance_verify --repo "/path/to/project" --lang tr
```

```text
Atelance Verify 0.3.0, Git durumu

Commit edilmemiş 3 dosya var
Testler çalıştırılmadı, kodun doğruluğu ve güvenliği kontrol edilmedi.

  Kapsam             Tüm değişiklikler
  Commit için hazır  1
  Henüz hazır değil  2
  Bakman gereken     2

Bakman gerekenler

 1. Test dosyası silinmiş veya adı değişmiş
    Yalnızca adını değiştirdiysen sorun yok. Sildiysen bu teste hâlâ ihtiyaç var mı, kontrol et.
      tests/checkout.test.ts

 2. Bağımlılık dosyası değişmiş
    Yeni paket eklendiyse paketi ve lisansını kontrol et.
      package.json

Değişen dosyalar

   M  package.json            Değişti
  M   src/checkout.ts         Değişti, commit için hazır
   D  tests/checkout.test.ts  Silindi
```

Terminal `python` komutunu bulamazsa `python3` veya `py` yaz. Tarayıcıda okunacak bir rapor için:

```sh
python -m atelance_verify --repo "/path/to/project" --format html --output review.html --lang tr
```

[Örnek raporu aç](https://verify.atelance.com/demo-tr.html). Rapor tek bir dosyadır. Betik içermez, dışarıdan hiçbir şey yüklemez. Dosyaları süzebilir, baktıklarını işaretleyebilir ve raporu yazdırabilirsin. İşaretler kaydedilmez.

| Seçenek | |
| --- | --- |
| `--repo KLASÖR` | Projenin klasörü. Varsayılan: bulunduğun klasör |
| `--scope all` | Henüz commit edilmemiş her şey. Varsayılan budur |
| `--scope staged` | Yalnızca `git add` ile hazırladıkların ve çakışmalar |
| `--scope working` | Yalnızca henüz hazırlamadıkların; yeni dosyalar ve çakışmalar dahil |
| `--format text`, `json`, `html` | Raporun türü. Varsayılan: `--output` ile verdiğin ad `html` veya `json` ile bitiyorsa bu tür, yoksa `text`. Metin terminalde renkli görünür, renkleri [`NO_COLOR`](https://no-color.org) kapatır |
| `--output DOSYA` | Raporu yeni bir dosyaya yazar. Araç, var olan bir dosyanın üzerine yazmaz |
| `--lang tr`, `en` | Raporun dili. Varsayılan: `en` |
| `--fail-on-findings` | Bakman gereken bir şey varsa 1 koduyla çıkar |
| `--version`, `--help` | Sürümü veya bu seçenek listesini yazar |

| Çıkış kodu | |
| --- | --- |
| `0` | Rapor tamamlandı |
| `1` | Yalnızca `--fail-on-findings` ile: bakman gereken bir şey var |
| `2` | Seçenekler, Git veya çıktı dosyası hataya neden oldu |

Bu klasörde `python -m pip install .` çalıştırırsan `atelance-verify` komutu da kurulur. Paket PyPI’da yoktur. Güvenmediğin bir projenin klasöründeysen `python -m atelance_verify` yerine bu komutu kullan. Yoksa Python, o projenin dosyalarını çalıştırabilir.

### Ne yapmaz?

- **Dosyalarını okumaz.** Yalnızca Git’in bildirdiklerini kullanır: `git status` çıktısını ve hangi dosyaların filtreden geçtiğini. Testleri, bağımlılıkları ve gizli bilgi içerebilecek dosyaları adlarından tanır. Bu yüzden bazılarını kaçırabilir veya yanılabilir.
- **Testlerini çalıştırmaz.** Listenin boş olması, kodun doğru veya güvenli olduğunu göstermez.
- **Depoyla gelen programları çalıştırmaz.** Bir projenin Git ayarları, `git status` komutuna başka programlar başlattırabilir: filtreler, hook’lar ve dosya izleyicileri. Araç bunları kapatır ve projenin içindeki bir Git’i asla kullanmaz.
- **Her şeyi listelemez.** Git’in yok saydığı dosyalar ve alt modüllerin içi listelenmez. Adı değişen dosya iki kez görünür: eski adıyla “Silindi”, yeni adıyla “Eklendi”. `git add` çalıştırana kadar yeni adın yanında “İzlenmiyor” yazar.
- **İnternete bağlanmaz,** kullanım verisi göndermez ve projeni değiştirmez.

Araç, bilgisayarında kurulu Git’i Git yapılandırma dosyalarındaki ayarlarınla çalıştırır. `GIT_CONFIG_GLOBAL` gibi ortam değişkenlerini dikkate almaz. Git LFS dahil hiçbir filtreyi başlatmaz. Bu yüzden filtreden geçen bir dosya, değişmediği hâlde listelenebilir. Rapor böyle dosyaları “kesin değil” diye işaretler. JSON raporunda bu değişikliklerin `"filtered": true` alanı vardır.

Raporlarda dosya yolları bulunur. Raporu paylaşmadan önce bunları kontrol et.

## Bu depo

| | |
| --- | --- |
| [`site/`](site) | Web sitesi, ziyaretçiye giden hâliyle. Framework ve bundler kullanılmıyor |
| [`src/`](src) | Sayfaların kaynağı: bir şablon, her dil için bir metin dosyası ve bağımlılığı olmayan bir derleme betiği |
| [`atelance_verify/`](atelance_verify) | Komut satırı aracı |
| [`tests/`](tests) | Testler: karşılaştırma motoru, komut satırı aracı ve gerçek bir tarayıcıda açılan site |
| [`examples/`](examples) | Komut satırı aracının örnek raporları ve bu kılavuzdaki görseller |

Verify’ı nasıl değiştireceğin, derleyeceğin ve test edeceğin [CONTRIBUTING.md](CONTRIBUTING.md) dosyasında yazıyor. Barındırma için [SITE_DEPLOYMENT.md](SITE_DEPLOYMENT.md), güvenlik sorunları için [SECURITY.md](SECURITY.md) dosyasına bak. Bu üç belge İngilizcedir.

[Atelance](https://atelance.com) tarafından geliştirildi. Lisansı [Apache 2.0](LICENSE). Yazı tipleri, PDF.js, PDF karakter tabloları ve özet fonksiyonları kendi lisanslarıyla gelir. Bu lisanslar, ait oldukları dosyaların yanındadır.
