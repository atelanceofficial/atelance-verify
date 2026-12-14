/* Apache-2.0 | Atelance Verify */
"use strict";
const locales={"en":["Start review","Compare folders","Review Git changes","Choose an earlier and a newer copy of your project. Files are compared locally; nothing is uploaded.","Earlier folder","Newer folder","Paste Git status output or choose a Verify JSON / raw status file. Run this command in your project folder:","Git status or JSON","Choose a file (optional)","Review now","Try an example","Clear","Download JSON","Changed paths","Items to check","No items found by these checks. This does not prove the code is correct.","Tests were not run. Code correctness and security are not verified.","Reviewing…","Could not read the input. Check the format and select two non-empty folders for a folder comparison. Quoted Git paths require a JSON or NUL-separated file.","Input too large: up to 10,000 paths, 64 MiB per file, 512 MiB combined folders, 8 MiB status input.","Example data, not your project.","Folder comparison","Git status review","Excluded files (.git and node_modules)","Added","Removed","Modified","File path","Status","Folder comparison checks file bytes, not Git history or code quality. Empty directories are not compared. Requires a browser that supports folder selection. Git mode uses the supplied list only.","No account. No API key. Your files stay in your browser.","Browser tool v1.0.0 · CLI v0.2.0","Report ready.","JavaScript is required for the browser review. The command-line tool below works without it."],"tr":["İncelemeyi başlat","Klasörleri karşılaştır","Git durumunu incele","Eski ve yeni proje klasörlerini seç. Dosyaların tarayıcında kalır.","Eski klasör","Yeni klasör","Komutu proje klasöründe çalıştır. Çıktıyı yapıştır veya Git çıktısını ya da Verify raporunu dosyadan aç.","Git çıktısı veya Verify raporu","Dosya seç","İncele","Örnek raporu gör","Seçimleri temizle","Raporu indir (JSON)","Değişen dosyalar","Kontrol önerileri","Kontrol önerisi yok.","Testler çalıştırılmadı. Kodun doğruluğu ve güvenliği kontrol edilmedi.","Rapor hazırlanıyor…","İnceleme tamamlanamadı. Seçtiğin dosyaları, klasörleri veya Git çıktısını kontrol et.","Sınır aşıldı. Daha küçük bir dosya, daha az dosya veya daha kısa bir Git çıktısı kullan.","Bu rapor örnek verilerle hazırlandı.","Klasör farkları","Git durum raporu","Atlanan dosyalar (.git ve node_modules)","Eklendi","Silindi","Değişti","İlgili dosyalar","Durum","Klasör karşılaştırması dosya içeriklerini karşılaştırır ve boş klasörleri atlar. Klasör seçebilen bir tarayıcı kullan. Git raporu, verdiğin durum listesini kullanır.","Dosyaların tarayıcında kalır. Hesap veya API anahtarı gerekmez.","Tarayıcı aracı v1.0.0 · Komut satırı v0.2.0","Rapor hazır.","Tarayıcıda incelemek için JavaScript’i aç. Komut satırı aracını da kullanabilirsin."],"de":["Prüfung starten","Ordner vergleichen","Git-Änderungen prüfen","Wählen Sie eine ältere und eine neuere Kopie Ihres Projekts. Dateien werden lokal verglichen; nichts wird hochgeladen.","Älterer Ordner","Neuerer Ordner","Fügen Sie die Git-Statusausgabe ein oder wählen Sie eine Verify-JSON- oder rohe Statusdatei. Führen Sie diesen Befehl im Projektordner aus:","Git-Status oder JSON","Datei wählen (optional)","Jetzt prüfen","Beispiel testen","Leeren","JSON herunterladen","Geänderte Pfade","Prüfpunkte","Keine Hinweise gefunden. Das beweist nicht, dass der Code korrekt ist.","Tests wurden nicht ausgeführt. Korrektheit und Sicherheit sind nicht bestätigt.","Prüfung läuft…","Eingabe nicht lesbar. Prüfen Sie das Format oder wählen Sie zwei nicht leere Ordner. Git-Pfade in Anführungszeichen benötigen JSON oder eine NUL-getrennte Datei.","Zu groß: maximal 10.000 Pfade, 64 MiB pro Datei, 512 MiB für beide Ordner, 8 MiB Statuseingabe.","Beispieldaten, nicht Ihr Projekt.","Ordnervergleich","Git-Statusprüfung","Ausgeschlossene Dateien (.git und node_modules)","Hinzugefügt","Gelöscht","Geändert","Dateipfad","Status","Der Ordnervergleich prüft Dateiinhalte auf Unterschiede, nicht Git-Historie oder Codequalität. Leere Ordner werden nicht verglichen. Der Browser muss Ordnerauswahl unterstützen. Der Git-Modus nutzt nur die bereitgestellte Liste.","Kein Konto, kein API-Schlüssel. Ihre Dateien bleiben im Browser.","Browser-Tool v1.0.0 · Kommandozeile v0.2.0","Bericht fertig.","Die Browserprüfung benötigt JavaScript. Das Kommandozeilen-Tool unten funktioniert ohne JavaScript."],"fr":["Lancer la revue","Comparer des dossiers","Examiner les changements Git","Choisissez une ancienne et une nouvelle copie du projet. Les fichiers sont comparés localement, sans envoi.","Ancien dossier","Nouveau dossier","Collez la sortie Git status ou choisissez un fichier JSON Verify ou un fichier de statut brut. Lancez cette commande dans le dossier du projet :","Statut Git ou JSON","Choisir un fichier (facultatif)","Examiner","Essayer un exemple","Effacer","Télécharger le JSON","Chemins modifiés","Points à vérifier","Aucun point détecté. Cela ne prouve pas que le code est correct.","Tests non exécutés. La validité et la sécurité du code ne sont pas vérifiées.","Examen en cours…","Entrée illisible. Vérifiez le format ou choisissez deux dossiers non vides. Les chemins Git entre guillemets nécessitent un JSON ou un fichier séparé par NUL.","Trop volumineux : 10 000 chemins, 64 Mio par fichier, 512 Mio pour les deux dossiers, 8 Mio pour le statut.","Données d’exemple, pas votre projet.","Comparaison de dossiers","Revue du statut Git","Fichiers exclus (.git et node_modules)","Ajouté","Supprimé","Modifié","Chemin du fichier","Statut","La comparaison détecte les différences de contenu, pas la qualité du code ni l’historique Git. Les dossiers vides sont ignorés. Le navigateur doit permettre de choisir des dossiers. Le mode Git utilise uniquement la liste fournie.","Sans compte ni clé API. Vos fichiers restent dans le navigateur.","Outil web v1.0.0 · Ligne de commande v0.2.0","Rapport prêt.","JavaScript est nécessaire à la revue web. L’outil en ligne de commande ci-dessous fonctionne sans JavaScript."],"es":["Iniciar revisión","Comparar carpetas","Revisar cambios de Git","Elija una copia anterior y otra nueva del proyecto. Los archivos se comparan localmente; no se envían.","Carpeta anterior","Carpeta nueva","Pegue la salida de Git status o seleccione un JSON de Verify o un archivo de estado sin procesar. Ejecute este comando en la carpeta del proyecto:","Estado de Git o JSON","Elegir archivo (opcional)","Revisar ahora","Probar un ejemplo","Limpiar","Descargar JSON","Rutas modificadas","Puntos que revisar","No se encontraron puntos. Esto no demuestra que el código sea correcto.","No se ejecutaron pruebas. No se verificó la corrección ni la seguridad del código.","Revisando…","No se pudo leer la entrada. Revise el formato o elija dos carpetas no vacías. Las rutas Git entre comillas requieren JSON o un archivo separado por NUL.","Entrada demasiado grande: 10 000 rutas, 64 MiB por archivo, 512 MiB entre carpetas, 8 MiB de estado.","Datos de ejemplo, no su proyecto.","Comparación de carpetas","Revisión del estado de Git","Archivos excluidos (.git y node_modules)","Añadido","Eliminado","Modificado","Ruta del archivo","Estado","La comparación detecta diferencias de contenido, no la calidad del código ni el historial de Git. No compara carpetas vacías. El navegador debe admitir la selección de carpetas. El modo Git usa solo la lista facilitada.","Sin cuenta ni clave API. Sus archivos permanecen en el navegador.","Herramienta web v1.0.0 · Línea de comandos v0.2.0","Informe listo.","La revisión web requiere JavaScript. La herramienta de línea de comandos funciona sin él."],"zh":["开始审查","比较文件夹","审查 Git 更改","选择项目的旧版本和新版本文件夹。文件仅在本地比较，不会上传。","旧文件夹","新文件夹","粘贴 Git 状态输出，或选择 Verify JSON 文件或原始状态文件。在项目文件夹中运行以下命令：","Git 状态或 JSON","选择文件（可选）","立即审查","试用示例","清空","下载 JSON","已更改的路径","待检查事项","未发现待检查事项。这不能证明代码正确。","尚未运行测试，代码的正确性和安全性未得到验证。","正在审查…","无法读取输入。请检查格式或选择两个非空文件夹。带引号的 Git 路径需要 JSON 或以 NUL 分隔的文件。","输入过大：最多 10,000 个路径，单文件 64 MiB，两文件夹合计 512 MiB，状态输入 8 MiB。","示例数据，不是您的项目。","文件夹比较","Git 状态审查","已排除的文件（.git 和 node_modules）","新增","删除","修改","文件路径","状态","文件夹比较检查文件内容是否不同，不检查 Git 历史或代码质量。不比较空文件夹。浏览器必须支持文件夹选择。Git 模式仅使用提供的列表。","无需账户或 API 密钥。您的文件保留在浏览器内。","网页工具 v1.0.0 · 命令行 v0.2.0","报告已生成。","网页审查需要 JavaScript。下方命令行工具无需 JavaScript。"],"ar":["ابدأ المراجعة","قارن المجلدات","راجع تغييرات Git","اختر نسخة قديمة ونسخة جديدة من مشروعك. تُقارن الملفات محلياً ولا تُرفع إلى الخادم.","المجلد القديم","المجلد الجديد","الصق مخرجات حالة Git أو اختر ملف JSON من Verify أو ملف حالة خاماً. نفّذ هذا الأمر في مجلد المشروع:","حالة Git أو JSON","اختر ملفاً (اختياري)","راجع الآن","جرّب مثالاً","مسح","تنزيل JSON","المسارات المتغيرة","نقاط للتحقق","لم تظهر ملاحظات في هذه الفحوص. هذا لا يثبت صحة الشيفرة.","لم تُشغّل الاختبارات. لم يتم التحقق من صحة الشيفرة أو أمانها.","جارٍ المراجعة…","تعذّرت قراءة المدخلات. تحقق من الصيغة أو اختر مجلدين غير فارغين. تحتاج مسارات Git المحاطة بعلامات اقتباس إلى JSON أو ملف مفصول بـ NUL.","المدخلات كبيرة جداً: 10,000 مسار، 64 MiB لكل ملف، 512 MiB للمجلدين معاً، 8 MiB لمدخلات الحالة.","بيانات نموذجية، وليست مشروعك.","مقارنة المجلدات","مراجعة حالة Git","الملفات المستبعدة (.git وnode_modules)","أُضيف","حُذف","تغيّر","مسار الملف","الحالة","تقارن الأداة محتوى الملفات للكشف عن الاختلافات، لا سجل Git أو جودة الشيفرة. لا تُقارن المجلدات الفارغة. يجب أن يدعم المتصفح اختيار المجلدات. يستخدم وضع Git القائمة المقدّمة فقط.","لا حساب ولا مفتاح API. تبقى ملفاتك في متصفحك.","أداة الويب v1.0.0 · سطر الأوامر v0.2.0","التقرير جاهز.","تتطلب المراجعة في المتصفح JavaScript. تعمل أداة سطر الأوامر أدناه من دونها."]};
const translations={"en":[["Git conflict","Resolve the conflict before committing."],["Test file removed","Check why the test was removed."],["Potentially sensitive path changed","Check configuration, access rules and secrets locally."],["Dependency file changed","Review the dependency changes and licenses."],["Only a lockfile changed","Check whether indirect dependency changes are expected."],["Code changed without detected test changes","Check existing test coverage and run relevant tests."],["Staged and unstaged changes","Review both versions of the file."],["Test file changed","Review the test and run it independently."],["New untracked files","Decide whether to add or ignore these files."]],"tr":[["Birleştirme çakışması","Commit oluşturmadan önce çakışmayı çöz."],["Test dosyası silindi","Silinen testin hâlâ gerekli olup olmadığına bak."],["Dosya gizli bilgi içerebilir","Gizli bilgileri, erişim kurallarını ve ayarları kendi cihazında kontrol et."],["Bağımlılık dosyası değişti","Paket değişikliklerini ve lisanslarını kontrol et."],["Bağımlılık kilit dosyası değişti","Paket listesinde değişiklik görünmüyor. Kilit dosyasındaki değişiklikleri kontrol et."],["Kod değişti, test değişikliği görünmüyor","İlgili testleri çalıştır. Yeni bir test gerekip gerekmediğine bak."],["Dosyanın bazı değişiklikleri commit için hazırlandı","Commit’e girecek değişiklikleri ve çalışma klasöründeki son değişiklikleri incele."],["Test dosyası değişti","Değişen testi incele ve çalıştır."],["Git’in izlemediği yeni dosyalar","Git’e ekleyeceğin ve yok sayacağın dosyaları belirle."]],"de":[["Git-Konflikt","Lösen Sie den Konflikt vor dem Commit."],["Testdatei gelöscht","Prüfen Sie, warum der Test entfernt wurde."],["Potenziell sensibler Pfad geändert","Prüfen Sie Konfiguration, Zugriffsregeln und Geheimnisse lokal."],["Abhängigkeitsdatei geändert","Prüfen Sie Abhängigkeiten und Lizenzen."],["Nur Lockdatei geändert","Prüfen Sie, ob indirekte Abhängigkeitsänderungen erwartet sind."],["Code geändert, keine Teständerung erkannt","Prüfen Sie die Testabdeckung und führen Sie relevante Tests aus."],["Vorgemerkte und nicht vorgemerkte Änderungen","Prüfen Sie beide Dateiversionen."],["Testdatei geändert","Prüfen Sie den Test und führen Sie ihn separat aus."],["Neue nicht erfasste Dateien","Entscheiden Sie, ob diese Dateien hinzugefügt oder ignoriert werden sollen."]],"fr":[["Conflit Git","Résolvez le conflit avant le commit."],["Fichier de test supprimé","Vérifiez pourquoi le test a été supprimé."],["Chemin potentiellement sensible modifié","Vérifiez localement la configuration, les accès et les secrets."],["Fichier de dépendances modifié","Vérifiez les dépendances et les licences."],["Seul le fichier de verrouillage a changé","Vérifiez si les changements de dépendances indirectes sont attendus."],["Code modifié sans changement de test détecté","Vérifiez la couverture et lancez les tests pertinents."],["Changements indexés et non indexés","Examinez les deux versions du fichier."],["Fichier de test modifié","Examinez le test et exécutez-le séparément."],["Nouveaux fichiers non suivis","Décidez de les ajouter ou de les ignorer."]],"es":[["Conflicto de Git","Resuelva el conflicto antes del commit."],["Archivo de prueba eliminado","Compruebe por qué se eliminó la prueba."],["Ruta potencialmente sensible modificada","Revise la configuración, los permisos y los secretos localmente."],["Archivo de dependencias modificado","Revise las dependencias y sus licencias."],["Solo cambió el archivo de bloqueo","Compruebe si se esperaban cambios de dependencias indirectas."],["Código modificado sin cambios de pruebas detectados","Revise la cobertura y ejecute las pruebas pertinentes."],["Cambios preparados y no preparados","Revise ambas versiones del archivo."],["Archivo de prueba modificado","Revise la prueba y ejecútela por separado."],["Archivos nuevos sin seguimiento","Decida si debe añadirlos o ignorarlos."]],"zh":[["Git 冲突","请在提交前解决冲突。"],["测试文件已删除","检查删除测试的原因。"],["可能敏感的路径已更改","在本地检查配置、访问规则和机密信息。"],["依赖文件已更改","检查依赖更改和许可证。"],["仅锁定文件发生更改","确认间接依赖更改是否符合预期。"],["代码已更改，但未检测到测试更改","检查现有测试覆盖率，并运行相关测试。"],["同时存在已暂存和未暂存的更改","检查文件的两个版本。"],["测试文件已更改","检查测试并单独运行。"],["新的未跟踪文件","决定添加还是忽略这些文件。"]],"ar":[["تعارض Git","حلّ التعارض قبل حفظ التغييرات."],["حُذف ملف اختبار","تحقق من سبب حذف الاختبار."],["تغيّر مسار قد يكون حساساً","راجع الإعدادات والصلاحيات والأسرار محلياً."],["تغيّر ملف التبعيات","راجع التغييرات في التبعيات وتراخيصها."],["تغيّر ملف القفل فقط","تحقق مما إذا كانت تغييرات التبعيات غير المباشرة متوقعة."],["تغيّرت الشيفرة ولم تُرصد تغييرات في الاختبارات","تحقق من تغطية الاختبارات وشغّل الاختبارات المناسبة."],["تغييرات مجهّزة وغير مجهّزة للحفظ","راجع نسختي الملف."],["تغيّر ملف اختبار","راجع الاختبار وشغّله بشكل مستقل."],["ملفات جديدة غير متتبّعة","حدد ما إذا كنت ستضيف هذه الملفات أم تتجاهلها."]]};
const ids=["conflict","test_removed","sensitive","manifest","lock_only","no_test_change","partial","test_changed","untracked"];
const fileCopy={"en":["Compare files","Select any file type. Choose the earlier and newer files to compare. Multiple files are matched by name; use folder mode to preserve subfolders. ZIP files are compared as files, not extracted.","Earlier files","Newer files","File comparison","Select at least one file on each side. Duplicate file names are not supported in file mode. Each file must be at most 64 MiB.","Choose a Git status or Verify JSON file (any extension). Other file contents cannot be read as Git status.","Compare files or folders to see changes. For Git-specific checks, choose Git review."],"tr":["Dosyaları karşılaştır","Eski ve yeni dosyaları seç. Verify aynı adlı dosyaları eşleştirir. Alt klasörleri de karşılaştırmak için “Klasör farkları”nı seç.","Eski dosyalar","Yeni dosyalar","Dosya farkları","Dosyalar karşılaştırılamadı. Bir tarafta aynı ada sahip dosyalar varsa bunlardan birini seçip yeniden dene.","Git çıktısını veya Verify raporunu dosyadan aç.","Sürümler arasındaki farkı görmek için dosyaları veya klasörleri karşılaştır. Projendeki Git değişiklikleri için “Git durumu”nu seç."],"de":["Dateien vergleichen","Wählen Sie beliebige Dateitypen. Wählen Sie ältere und neuere Dateien. Mehrere Dateien werden nach Namen zugeordnet; für Unterordner nutzen Sie den Ordnermodus. ZIP-Dateien werden nicht entpackt.","Ältere Dateien","Neuere Dateien","Dateivergleich","Wählen Sie auf beiden Seiten mindestens eine Datei. Doppelte Dateinamen sind nicht möglich. Maximal 64 MiB pro Datei.","Wählen Sie eine Git-Status- oder Verify-JSON-Datei (beliebige Endung). Andere Inhalte sind kein Git-Status.","Vergleichen Sie Dateien oder Ordner. Für Git-spezifische Prüfungen wählen Sie Git."],"fr":["Comparer des fichiers","Choisissez tout type de fichier. Sélectionnez les anciennes et nouvelles versions. Les fichiers sont associés par nom ; utilisez le mode dossiers pour conserver les sous-dossiers. Les ZIP ne sont pas décompressés.","Anciens fichiers","Nouveaux fichiers","Comparaison de fichiers","Choisissez au moins un fichier de chaque côté. Les noms en double ne sont pas acceptés. Maximum 64 Mio par fichier.","Choisissez un fichier de statut Git ou JSON Verify (toute extension). Les autres contenus ne sont pas des statuts Git.","Comparez des fichiers ou des dossiers. Pour les vérifications propres à Git, choisissez le mode Git."],"es":["Comparar archivos","Seleccione cualquier tipo de archivo. Elija las versiones anteriores y nuevas. Los archivos se emparejan por nombre; use carpetas para conservar subcarpetas. Los ZIP no se descomprimen.","Archivos anteriores","Archivos nuevos","Comparación de archivos","Seleccione al menos un archivo en cada lado. No se admiten nombres duplicados. Máximo 64 MiB por archivo.","Elija un archivo de estado Git o JSON de Verify (cualquier extensión). Otros contenidos no son estados Git.","Compare archivos o carpetas. Para las comprobaciones específicas de Git, elija el modo Git."],"zh":["比较文件","可选择任意文件类型。请选择旧文件和新文件。多个文件按名称匹配；如需保留子文件夹，请使用文件夹模式。ZIP 文件不会解压。","旧文件","新文件","文件比较","请在两侧各选择至少一个文件。文件模式不支持重复文件名。单个文件最多 64 MiB。","选择 Git 状态文件或 Verify JSON 文件（不限扩展名）。其他文件内容不能作为 Git 状态读取。","比较文件或文件夹以查看更改。如需 Git 专用检查，请选择 Git 模式。"],"ar":["قارن الملفات","اختر أي نوع من الملفات. حدّد الملفات القديمة والجديدة للمقارنة. تُطابق الملفات حسب الاسم؛ استخدم وضع المجلدات للحفاظ على المجلدات الفرعية. لا تُفك ملفات ZIP.","الملفات القديمة","الملفات الجديدة","مقارنة الملفات","اختر ملفاً واحداً على الأقل في كل جانب. لا تُقبل أسماء الملفات المكررة. الحد الأقصى لكل ملف 64 MiB.","اختر ملف حالة Git أو JSON من Verify (أي امتداد). لا يمكن قراءة المحتويات الأخرى كحالة Git.","قارن الملفات أو المجلدات لمعرفة التغييرات. اختر وضع Git للفحوص الخاصة به."]};
const singleCopy={"en":["Analyze one file","Select a single file of any type. Verify calculates its fingerprint and checks recognized file headers. For UTF-8 text up to 4 MiB, it also checks line count, JSON syntax and possible conflict markers.","Select file","File analysis","File name","Size (bytes)","Detected format","SHA-256 fingerprint","Lines","JSON syntax","Valid","Invalid","Not checked","Unknown / binary","No findings from these limited checks.","Choose one file and try again.","A single file cannot reveal changes from an earlier version. Archives and documents are not unpacked or fully validated. No code is executed.","Empty file","Check whether the file should contain data.","File header does not match extension","Check the file format; this is not proof of corruption.","Invalid JSON syntax","Check the JSON structure.","Possible merge conflict markers","Review the text for unresolved merge conflicts.","JSON not checked","UTF-8 text up to 4 MiB is required for the syntax check.","Potentially sensitive file name","Avoid sharing private keys or credentials.","Analyze one file, compare versions, or review Git changes."],"tr":["Tek dosya","Dosya türünü, boyutunu ve SHA-256 parmak izini gör. Verify 4 MiB’a kadar UTF-8 metinlerde satırları sayar, JSON biçimini ve çakışma işaretlerini kontrol eder.","İncelemek için bir dosya seç.","Dosya raporu","Dosya adı","Boyut (bayt)","Dosya türü","Dosya parmak izi (SHA-256)","Satır sayısı","JSON biçimi","Geçerli","Geçersiz","Kontrol edilmedi","Bilinmiyor","Kontrol önerisi yok.","Dosya okunamadı. Dosyayı yeniden seçip dene.","Verify dosyanı tarayıcıda okur. Sürümleri karşılaştırmak için “Dosya farkları”na geç.","Dosya boş","Dosyanın boş olması gerekip gerekmediğine bak.","Dosya uzantısı içeriğiyle eşleşmiyor","Dosyanın doğru biçimde kaydedildiğini kontrol et.","JSON biçimi geçersiz","Dosyadaki JSON yazımını kontrol et.","Olası birleştirme çakışması","Çakışan satırları incele ve gerekirse çakışmayı çöz.","JSON biçimi kontrol edilemedi","Kontrol için dosya UTF-8 biçiminde ve en fazla 4 MiB olmalı.","Dosya gizli bilgi içerebilir","Özel anahtar ve giriş bilgisi içeren dosyaları kendi cihazında tut.","Bir dosyayı incele, iki sürümü karşılaştır veya Git durumuna bak."],"de":["Eine Datei analysieren","Wählen Sie eine Datei beliebigen Typs. Verify berechnet den Fingerabdruck und prüft bekannte Dateiköpfe. UTF-8-Text bis 4 MiB wird auch auf Zeilenzahl, JSON-Syntax und mögliche Konfliktmarkierungen geprüft.","Datei auswählen","Dateianalyse","Dateiname","Größe (Bytes)","Erkanntes Format","SHA-256-Fingerabdruck","Zeilen","JSON-Syntax","Gültig","Ungültig","Nicht geprüft","Unbekannt / binär","Keine Hinweise bei diesen begrenzten Prüfungen.","Wählen Sie eine Datei und versuchen Sie es erneut.","Eine einzelne Datei zeigt keine Änderungen gegenüber einer früheren Version. Archive und Dokumente werden nicht entpackt oder vollständig geprüft. Kein Code wird ausgeführt.","Leere Datei","Prüfen Sie, ob die Datei Daten enthalten sollte.","Dateikopf passt nicht zur Endung","Prüfen Sie das Format; dies beweist keinen Defekt.","Ungültige JSON-Syntax","Prüfen Sie die JSON-Struktur.","Mögliche Konfliktmarkierungen","Prüfen Sie den Text auf ungelöste Zusammenführungskonflikte.","JSON nicht geprüft","Für die Syntaxprüfung ist UTF-8-Text bis 4 MiB nötig.","Potenziell sensibler Dateiname","Teilen Sie keine privaten Schlüssel oder Zugangsdaten.","Analysieren Sie eine Datei, vergleichen Sie Versionen oder prüfen Sie Git-Änderungen."],"fr":["Analyser un fichier","Choisissez un fichier de tout type. Verify calcule son empreinte et vérifie les en-têtes reconnus. Pour le texte UTF-8 jusqu’à 4 Mio, il vérifie aussi le nombre de lignes, la syntaxe JSON et les marqueurs de conflit possibles.","Choisir un fichier","Analyse du fichier","Nom du fichier","Taille (octets)","Format détecté","Empreinte SHA-256","Lignes","Syntaxe JSON","Valide","Invalide","Non vérifié","Inconnu / binaire","Aucun constat lors de ces vérifications limitées.","Choisissez un fichier et réessayez.","Un fichier seul ne révèle pas les changements par rapport à une version précédente. Les archives et documents ne sont ni décompressés ni entièrement validés. Aucun code n’est exécuté.","Fichier vide","Vérifiez si le fichier doit contenir des données.","En-tête incompatible avec l’extension","Vérifiez le format ; cela ne prouve pas une corruption.","Syntaxe JSON invalide","Vérifiez la structure JSON.","Marqueurs de conflit possibles","Recherchez les conflits de fusion non résolus.","JSON non vérifié","La vérification nécessite du texte UTF-8 jusqu’à 4 Mio.","Nom de fichier potentiellement sensible","Ne partagez pas de clés privées ni d’identifiants.","Analysez un fichier, comparez des versions ou examinez les changements Git."],"es":["Analizar un archivo","Elija un archivo de cualquier tipo. Verify calcula su huella y comprueba las cabeceras reconocidas. Para texto UTF-8 de hasta 4 MiB, también comprueba las líneas, la sintaxis JSON y posibles marcadores de conflicto.","Elegir archivo","Análisis del archivo","Nombre del archivo","Tamaño (bytes)","Formato detectado","Huella SHA-256","Líneas","Sintaxis JSON","Válida","No válida","No comprobada","Desconocido / binario","Sin hallazgos en estas comprobaciones limitadas.","Elija un archivo e inténtelo de nuevo.","Un solo archivo no revela cambios frente a una versión anterior. No se descomprimen ni validan por completo archivos comprimidos o documentos. No se ejecuta código.","Archivo vacío","Compruebe si el archivo debería contener datos.","La cabecera no coincide con la extensión","Compruebe el formato; esto no demuestra corrupción.","Sintaxis JSON no válida","Revise la estructura JSON.","Posibles marcadores de conflicto","Revise el texto en busca de conflictos de fusión pendientes.","JSON no comprobado","La comprobación requiere texto UTF-8 de hasta 4 MiB.","Nombre de archivo potencialmente sensible","No comparta claves privadas ni credenciales.","Analice un archivo, compare versiones o revise los cambios de Git."],"zh":["分析单个文件","选择任意类型的单个文件。Verify 计算文件指纹并检查可识别的文件头。对不超过 4 MiB 的 UTF-8 文本，还检查行数、JSON 语法及可能的合并冲突标记。","选择文件","文件分析","文件名","大小（字节）","检测到的格式","SHA-256 指纹","行数","JSON 语法","有效","无效","未检查","未知 / 二进制","这些有限检查未发现问题。","请选择一个文件后重试。","单个文件无法确定与旧版本的差异。压缩包和文档不会被解包或完整验证。不会执行代码。","空文件","检查文件是否应包含数据。","文件头与扩展名不符","请检查文件格式；这并不能证明文件损坏。","JSON 语法无效","检查 JSON 结构。","可能存在合并冲突标记","检查文本是否存在未解决的合并冲突。","未检查 JSON","语法检查需要不超过 4 MiB 的 UTF-8 文本。","文件名可能涉及敏感信息","请勿分享私钥或凭据。","分析单个文件、比较版本或审查 Git 更改。"],"ar":["حلّل ملفاً واحداً","اختر ملفاً واحداً من أي نوع. يحسب Verify بصمته ويفحص ترويسات الملفات المعروفة. ويفحص عدد الأسطر وصياغة JSON وعلامات التعارض المحتملة في نص UTF-8 حتى 4 MiB.","اختر ملفاً","تحليل الملف","اسم الملف","الحجم (بايت)","الصيغة المكتشفة","بصمة SHA-256","الأسطر","صياغة JSON","صحيحة","غير صحيحة","لم تُفحص","غير معروف / ثنائي","لا ملاحظات في هذه الفحوص المحدودة.","اختر ملفاً واحداً وحاول مجدداً.","لا يكشف ملف واحد التغييرات مقارنة بإصدار سابق. لا تُفك الأرشيفات والوثائق ولا تُفحص بالكامل. لا تُنفّذ الشيفرة.","ملف فارغ","تحقق مما إذا كان ينبغي أن يحتوي الملف على بيانات.","ترويسة الملف لا تطابق الامتداد","تحقق من الصيغة؛ لا يثبت هذا تلف الملف.","صياغة JSON غير صحيحة","راجع بنية JSON.","علامات تعارض دمج محتملة","راجع النص بحثاً عن تعارضات دمج لم تُحل.","لم يُفحص JSON","يتطلب فحص الصياغة نص UTF-8 حتى 4 MiB.","اسم ملف قد يكون حساساً","لا تشارك المفاتيح الخاصة أو بيانات الاعتماد.","حلّل ملفاً واحداً أو قارن الإصدارات أو راجع تغييرات Git."]};
const formCopy = {
 en: {
  inspect: "Inspect file",
  reviewGit: "Review Git status",
  missingFiles: "Select files on both sides.",
  missingFolders: "Select both folders.",
  missingGit: "Paste Git status output or choose a Git status or Verify JSON file.",
  folderError: "Check that both folders contain files outside .git and node_modules.",
  gitError: "Check the Git status format or use a Verify JSON report. Use a NUL-separated status file for quoted paths.",
  fileCount: n => `${n} ${n === "1" ? "file" : "files"}`,
 },
 tr: {
  inspect: "Dosyayı incele",
  reviewGit: "Git durumunu incele",
  missingFiles: "Eski ve yeni dosyaları seç.",
  missingFolders: "Eski ve yeni klasörleri seç.",
  missingGit: "Git çıktısını veya Verify Git raporunu ekle.",
  missingGitText: "Git çıktısını veya Verify Git raporunu yapıştır.",
  missingGitFile: "Git çıktısını veya Verify Git raporunu dosyadan aç.",
  folderError: "Klasörler karşılaştırılamadı. İki klasörde de .git ve node_modules dışında dosya olmalı.",
  gitError: "Git verisi tanınmadı. Git durum çıktısı veya Verify Git raporu (JSON) kullan.",
  singleLimit: "Dosya 64 MiB sınırını aşıyor. Daha küçük bir dosya seç.",
  gitLimit: "Git çıktısı çok büyük. En çok 8 MiB ve 10.000 dosya yolu kullan.",
  unchangedFiles: "Karşılaştırılan dosyalarda fark yok.",
  unchangedGit: "Bu Git çıktısında değişiklik yok.",
  fileCount: n => `${n} dosya`,
  commandCopied: "Komut kopyalandı.",
  copyFailed: "Komut kopyalanamadı. Metni seçip kopyala.",
 },
 de: {
  inspect: "Datei prüfen",
  reviewGit: "Git-Status prüfen",
  missingFiles: "Wählen Sie auf beiden Seiten Dateien aus.",
  missingFolders: "Wählen Sie beide Ordner aus.",
  missingGit: "Fügen Sie die Git-Statusausgabe ein oder wählen Sie eine Status- oder Verify-JSON-Datei.",
  folderError: "Prüfen Sie, ob beide Ordner Dateien außerhalb von .git und node_modules enthalten.",
  gitError: "Prüfen Sie das Git-Statusformat oder verwenden Sie einen Verify-JSON-Bericht. Nutzen Sie bei Pfaden in Anführungszeichen eine NUL-getrennte Statusdatei.",
  fileCount: n => `${n} ${n === "1" ? "Datei" : "Dateien"}`,
 },
 fr: {
  inspect: "Analyser le fichier",
  reviewGit: "Examiner le statut Git",
  missingFiles: "Sélectionnez des fichiers des deux côtés.",
  missingFolders: "Sélectionnez les deux dossiers.",
  missingGit: "Collez la sortie de git status ou choisissez un fichier de statut Git ou JSON Verify.",
  folderError: "Vérifiez que chaque dossier contient des fichiers en dehors de .git et de node_modules.",
  gitError: "Vérifiez le format du statut Git ou utilisez un rapport JSON Verify. Pour les chemins entre guillemets, utilisez un fichier de statut séparé par NUL.",
  fileCount: n => `${n} ${n === "1" ? "fichier" : "fichiers"}`,
 },
 es: {
  inspect: "Analizar el archivo",
  reviewGit: "Revisar el estado de Git",
  missingFiles: "Seleccione archivos en ambos lados.",
  missingFolders: "Seleccione ambas carpetas.",
  missingGit: "Pegue la salida de git status o elija un archivo de estado de Git o JSON de Verify.",
  folderError: "Compruebe que ambas carpetas contienen archivos fuera de .git y node_modules.",
  gitError: "Compruebe el formato del estado de Git o use un informe JSON de Verify. Para rutas entre comillas, use un archivo de estado separado por NUL.",
  fileCount: n => `${n} ${n === "1" ? "archivo" : "archivos"}`,
 },
 zh: {
  inspect: "分析文件",
  reviewGit: "审查 Git 状态",
  missingFiles: "请选择两侧的文件。",
  missingFolders: "请选择两个文件夹。",
  missingGit: "请粘贴 Git 状态输出，或选择 Git 状态文件或 Verify JSON 文件。",
  folderError: "请确认两个文件夹在 .git 和 node_modules 以外都包含文件。",
  gitError: "请检查 Git 状态格式或使用 Verify JSON 报告。带引号的路径请使用以 NUL 分隔的状态文件。",
  fileCount: n => `${n} 个文件`,
 },
 ar: {
  inspect: "حلّل الملف",
  reviewGit: "راجع حالة Git",
  missingFiles: "اختر ملفات على الجانبين.",
  missingFolders: "اختر المجلدين.",
  missingGit: "الصق مخرجات حالة Git أو اختر ملف حالة Git أو ملف JSON من Verify.",
  folderError: "تأكد من وجود ملفات في كل مجلد خارج ‎.git و node_modules.",
  gitError: "تحقق من صيغة حالة Git أو استخدم تقرير JSON من Verify. للمسارات بين علامتي اقتباس استخدم ملف حالة مفصولاً بـ NUL.",
  fileCount: n => `${n} ملف`,
 },
};

(function browser(){
 const lang=document.documentElement.lang.split("-")[0],a=locales[lang]||locales.en, f=translations[lang]||translations.en, b=fileCopy[lang]||fileCopy.en, q=singleCopy[lang]||singleCopy.en, E=VerifyEngine;
 const $=id=>document.getElementById(id),controls=$("review-controls");if(!controls)return;
 const copy = formCopy[lang] || formCopy.en;
 const modeNames = ["single", "files", "folder", "git"];
 const actions = {single: copy.inspect, files: b[0], folder: a[1], git: copy.reviewGit};
 const pickerIds = ["single-file", "files-old", "files-new", "folder-old", "folder-new", "git-file"];
 const pickers = pickerIds.map($);
 const singleFile = $("single-file");
 const run = $("run-review");
 const message = $("review-message");
 const resultPanel = $("review-result");
 const resultTitle = $("result-title");
 const readableDownload = $("save-readable-report");
 const gitText = $("git-input");
 const gitFile = $("git-file");
 const gitSourceIds = ["git-source-text", "git-source-file", "git-text-panel", "git-file-panel"];
 const hasGitSourceSwitch = gitSourceIds.every(id => $(id));
 const number = new Intl.NumberFormat(formCopy[lang] ? lang : "en", {maximumFractionDigits: 1});
 const lockable = [...pickers, gitText, ...modeNames.map(value => $(`mode-${value}`)),
  ...["try-example", "clear-review", "save-report", "save-readable-report", "git-source-text", "git-source-file", "copy-git-command"].map($).filter(Boolean)];
 let mode = "single";
 let gitSource = "text";
 let busy = false;
 let result = null;

 const changeCopy=({"en":["AI change verification","Expected paths (optional; one per line, folders end with /)","Local pattern checks; no AI model or tests run. Hints are not proof of defects or intent.","Scanned","Skipped","No additional hints in scanned files","Possible credential or private key","Potentially unsafe HTML operation","Possible dynamic code execution","Possible unused variable","Function removed","Function added","Class removed","Class added","Export removed","Test declaration removed","Fewer assertion lines","Outside expected paths","Merge conflict marker","Results limited","Line"],"tr":["Yapay zekâ değişikliklerini doğrula","Beklenen dosya yolları (isteğe bağlı; her satıra bir yol, klasörler / ile biter)","Yerel kod kalıbı kontrolleri; yapay zekâ modeli veya test çalıştırılmaz. Bulgular kesin hata veya niyet kanıtı değildir.","İncelenen","Atlanan","İncelenen dosyalarda ek bulgu yok","Olası erişim anahtarı veya özel anahtar","Potansiyel güvensiz HTML işlemi","Olası dinamik kod çalıştırma","Olası kullanılmayan değişken","İşlev kaldırıldı","İşlev eklendi","Sınıf kaldırıldı","Sınıf eklendi","Dışa aktarma kaldırıldı","Test tanımı kaldırıldı","Doğrulama satırları azaldı","Beklenen yolların dışında","Birleştirme çakışması işareti","Sonuçlar sınırlandırıldı","Satır"],"de":["KI-Änderungen prüfen","Erwartete Pfade (optional; einer pro Zeile, Ordner enden mit /)","Lokale Musterprüfung; kein KI-Modell und keine Tests. Hinweise sind keine Beweise.","Geprüft","Übersprungen","Keine weiteren Hinweise","Möglicher Zugangsschlüssel","Potenziell unsichere HTML-Operation","Mögliche dynamische Codeausführung","Möglicherweise ungenutzte Variable","Funktion entfernt","Funktion hinzugefügt","Klasse entfernt","Klasse hinzugefügt","Export entfernt","Test entfernt","Weniger Assertions","Außerhalb erwarteter Pfade","Merge-Konfliktmarker","Ergebnisse begrenzt","Zeile"],"fr":["Vérifier les changements IA","Chemins attendus (facultatif ; un par ligne, dossiers terminés par /)","Analyse locale de motifs, sans modèle IA ni tests. Les indices ne sont pas des preuves.","Analysés","Ignorés","Aucun autre indice","Identifiant ou clé privée possible","Opération HTML potentiellement dangereuse","Exécution dynamique possible","Variable potentiellement inutilisée","Fonction supprimée","Fonction ajoutée","Classe supprimée","Classe ajoutée","Export supprimé","Test supprimé","Moins d’assertions","Hors des chemins attendus","Marqueur de conflit","Résultats limités","Ligne"],"es":["Verificar cambios de IA","Rutas esperadas (opcional; una por línea, carpetas terminadas en /)","Análisis local de patrones, sin modelo de IA ni pruebas. Los indicios no son pruebas de defectos.","Analizados","Omitidos","Sin indicios adicionales","Posible credencial o clave privada","Operación HTML potencialmente insegura","Posible ejecución dinámica","Posible variable sin uso","Función eliminada","Función añadida","Clase eliminada","Clase añadida","Exportación eliminada","Prueba eliminada","Menos aserciones","Fuera de las rutas esperadas","Marcador de conflicto","Resultados limitados","Línea"],"zh":["验证 AI 代码变更","预期路径（可选；每行一个，目录以 / 结尾）","仅在本地检查代码模式，不调用 AI 或运行测试。提示并非缺陷或意图的证明。","已扫描","已跳过","未发现其他提示","可能的凭据或私钥","可能不安全的 HTML 操作","可能动态执行代码","可能未使用的变量","函数已删除","函数已添加","类已删除","类已添加","导出已删除","测试声明已删除","断言行减少","超出预期路径","合并冲突标记","结果受限","行"],"ar":["التحقق من تغييرات الذكاء الاصطناعي","المسارات المتوقعة (اختياري؛ مسار لكل سطر، المجلدات تنتهي بـ /)","فحص أنماط محلي دون نموذج ذكاء اصطناعي أو اختبارات. النتائج مؤشرات وليست أدلة قاطعة.","تم الفحص","تم التخطي","لا مؤشرات إضافية","بيانات اعتماد أو مفتاح خاص محتمل","عملية HTML قد تكون غير آمنة","تنفيذ ديناميكي محتمل","متغير قد يكون غير مستخدم","حُذفت دالة","أضيفت دالة","حُذفت فئة","أضيفت فئة","حُذف تصدير","حُذف تعريف اختبار","انخفضت أسطر التأكيد","خارج المسارات المتوقعة","علامة تعارض دمج","النتائج محدودة","السطر"]})[lang]||(["AI change verification","Expected paths (optional; one per line, folders end with /)","Local pattern checks; no AI model or tests run. Hints are not proof of defects or intent.","Scanned","Skipped","No additional hints in scanned files","Possible credential or private key","Potentially unsafe HTML operation","Possible dynamic code execution","Possible unused variable","Function removed","Function added","Class removed","Class added","Export removed","Test declaration removed","Fewer assertion lines","Outside expected paths","Merge conflict marker","Results limited","Line"]);
 const changeIds=["secret","unsafe_html","dynamic_execution","unused_variable","removed_function","added_function","removed_class","added_class","removed_export","removed_test","reduced_assertions","outside_scope","conflict"];
 const scopeBox=elem("div",undefined,"review-panel");
 const scopeLabel=elem("label",changeCopy[1]);scopeLabel.htmlFor="expected-paths";
 const scopeInput=elem("textarea");scopeInput.id="expected-paths";scopeInput.rows=3;scopeInput.maxLength=8192;
 scopeBox.append(scopeLabel,scopeInput,elem("p",changeCopy[2],"fine"));
 run.parentElement.before(scopeBox);lockable.push(scopeInput);scopeInput.addEventListener("input",inputChanged);
 function expectedScope(){return [...new Set(scopeInput.value.split(/\r\n|\n|\r/).map(x=>x.trim()).filter(Boolean))];}
 function evidenceLabel(id){return changeCopy[6+changeIds.indexOf(id)]||id;}
 function evidenceLines(review){
  const lines=[changeCopy[0],changeCopy[2],changeCopy[3]+": "+review.scanned_files+" · "+changeCopy[4]+": "+review.skipped_paths.length];
  if(review.truncated)lines.push(changeCopy[19]);
  for(const f of review.findings){lines.push(evidenceLabel(f.id)+" — "+E.visible(f.path)+(f.line===null?"":" · "+changeCopy[20]+" "+f.line)+(f.subject?" · "+E.visible(f.subject):""));}
  if(!review.findings.length&&review.scanned_files)lines.push(changeCopy[5]);
  for(const path of review.skipped_paths)lines.push(changeCopy[4]+": "+E.visible(path));
  return lines;
 }
 function renderEvidence(review,target){
  result.code_review=review;
  const section=elem("section",undefined,"review-finding");
  section.append(elem("h4",changeCopy[0]),elem("p",changeCopy[2]),elem("p",changeCopy[3]+": "+review.scanned_files+" · "+changeCopy[4]+": "+review.skipped_paths.length));
  if(review.truncated)section.append(elem("p",changeCopy[19]));
  if(!review.findings.length&&review.scanned_files)section.append(elem("p",changeCopy[5]));
  const ul=elem("ul");for(const f of review.findings){const li=elem("li"),code=elem("code",E.visible(f.path)+(f.line===null?"":" · "+changeCopy[20]+" "+f.line));code.dir="auto";li.append(elem("strong",evidenceLabel(f.id)), " — ",code);if(f.subject)li.append(" · ",elem("bdi",E.visible(f.subject)));ul.append(li);}if(review.findings.length)section.append(ul);
  if(review.skipped_paths.length){const detail=elem("details"),list=elem("ul");for(const path of review.skipped_paths)list.append(elem("li",E.visible(path)));detail.append(elem("summary",changeCopy[4]+" ("+review.skipped_paths.length+")"),list);section.append(detail);}
  target.append(section);
 }


 function missingInput() {
  if (mode === "single") return singleFile.files.length ? "" : q[2];
  if (mode === "files") return $("files-old").files.length && $("files-new").files.length ? "" : copy.missingFiles;
  if (mode === "folder") return $("folder-old").files.length && $("folder-new").files.length ? "" : copy.missingFolders;
  if (hasGitSourceSwitch) {
   if (gitSource === "file") return gitFile.files.length ? "" : (copy.missingGitFile || copy.missingGit);
   return /\S/.test(gitText.value) ? "" : (copy.missingGitText || copy.missingGit);
  }
  return gitFile.files.length || /\S/.test(gitText.value) ? "" : copy.missingGit;
 }

 function updateAction(missing = missingInput()) {
  run.disabled = busy || Boolean(missing);
  run.textContent = busy ? a[17] : actions[mode];
 }

 function lock(flag) {
  busy = flag;
  controls.dataset.busy = String(flag);
  for (const input of lockable) input.disabled = flag;
  updateAction();
 }

 function clearResult() {
  result = null;
  resultPanel.hidden = true;
  message.textContent = "";
  message.removeAttribute("data-error");
  $("finding-list").replaceChildren();
  $("changed-list").replaceChildren();
 }
 function inputChanged() {
  clearResult();
  const missing = missingInput();
  updateAction(missing);
  message.textContent = missing;
 }

 function setMode(value) {
  if (busy) return;
  mode = value;
  scopeBox.hidden = mode !== "files" && mode !== "folder";
  for (const name of modeNames) {
   $(`mode-${name}`).setAttribute("aria-pressed", String(name === mode));
   $(`${name}-panel`).hidden = name !== mode;
  }
  inputChanged();
 }

 function setGitSource(value) {
  gitSource = value;
  if (hasGitSourceSwitch) {
   for (const name of ["text", "file"]) {
    $(`git-source-${name}`).setAttribute("aria-pressed", String(name === value));
    $(`git-${name}-panel`).hidden = name !== value;
   }
  }
  inputChanged();
 }

 function formatSize(bytes) {
  if (bytes >= 1024 * 1024) return `${number.format(bytes / (1024 * 1024))} MiB`;
  if (bytes >= 1024) return `${number.format(bytes / 1024)} KiB`;
  return `${number.format(bytes)} B`;
 }

 function addPickerFeedback(input) {
  const feedback = elem("span", "", "input-feedback");
  feedback.id = `${input.id}-feedback`;
  feedback.setAttribute("aria-hidden", "true");
  const descriptionIds = [input.getAttribute("aria-describedby"), feedback.id].filter(Boolean);
  input.setAttribute("aria-describedby", descriptionIds.join(" "));
  input.after(feedback);
  return () => {
   const files = input.files;
   feedback.replaceChildren();
   feedback.hidden = !files.length;
   if (!files.length) return;
   const first = files[0];
   const isFolder = input.id.startsWith("folder-");
   const name = isFolder ? (first.webkitRelativePath || "").split("/")[0] : files.length === 1 ? first.name : "";
   const detail = isFolder || files.length > 1 ? copy.fileCount(number.format(files.length)) : formatSize(first.size);
   if (name) feedback.append(elem("bdi", E.visible(name)), " · ");
   feedback.append(elem("bdi", detail));
  };
 }
 function elem(tag,value,cls){const el=document.createElement(tag);if(value!==undefined)el.textContent=value;if(cls)el.className=cls;return el;}
 function render(changes,source,example=false,excluded=0){
  $("single-details").hidden=true;$("comparison-details").hidden=false;
  const rows=E.validate(changes),findings=E.analyze(rows,source);result={schema_version:source==="git"?1:source==="files"?"verify-files-1":"verify-folder-1",version:"1.1.0",language:lang,source,example,test_status:"not_run",excluded_files:excluded,changes:rows,findings:findings.map(x=>({id:x.id,paths:x.paths,title:f[ids.indexOf(x.id)][0],next_step:f[ids.indexOf(x.id)][1]}))};
  $("result-title").textContent=source==="files"?b[4]:source==="folder"?a[21]:a[22];$("example-notice").hidden=!example;$("changed-count").textContent=String(rows.length);$("finding-count").textContent=String(findings.length);$("excluded-count").textContent=source==="folder"?a[23]+": "+excluded:"";
  const list=document.createDocumentFragment();
  const emptyMessage = source === "git" ? copy.unchangedGit : copy.unchangedFiles;
  if (!findings.length) list.append(elem("p", !rows.length && emptyMessage ? emptyMessage : a[15], "fine"));
  for(const finding of result.findings){const card=elem("article",undefined,"review-finding"),title=elem("h4",finding.title),step=elem("p",finding.next_step),detail=elem("details"),summary=elem("summary",a[27]+" · "+finding.paths.length),ul=elem("ul");for(const path of finding.paths){const li=elem("li"),code=elem("code",E.visible(path));code.dir="ltr";li.append(code);ul.append(li);}detail.append(summary,ul);card.append(title,step,detail);list.append(card);}
  $("finding-list").replaceChildren(list);
  const table=document.createDocumentFragment();for(const row of rows){const tr=elem("tr"),td=elem("td",statusLabel(row.status,source)),p=elem("td"),code=elem("code",E.visible(row.path));code.dir="ltr";p.append(code);tr.append(td,p);table.append(tr);}
  $("changed-list").replaceChildren(table);
  $("changed-list").closest(".review-table-wrap").hidden = !rows.length;
 }

 function statusLabel(status, source) {
  if (source === "git") return status.replace(/ /g, "·");
  return status === "A " ? a[24] : status === " D" ? a[25] : a[26];
 }

 function singleFacts(file) {
  return [
   [q[4], E.visible(file.name)],
   [q[5], number.format(file.size)],
   [q[6], file.format === "unknown" ? q[13] : file.format],
   [q[8], file.lines === null ? q[12] : number.format(file.lines)],
   [q[9], q[file.json === "valid" ? 10 : file.json === "invalid" ? 11 : 12]],
   [q[7], file.sha256],
  ];
 }

function renderSingle(r){
 const lookup={empty:17,signature:19,json:21,conflict:23,json_unchecked:25,sensitive:27};
 const findings=r.findings.map(id=>({id,title:q[lookup[id]],next_step:q[lookup[id]+1]}));
 result={schema_version:"verify-single-1",version:"1.1.0",language:lang,source:"single",test_status:"not_run",file:{...r,findings:undefined,code_review:undefined},findings};
 $("result-title").textContent=q[3];$("example-notice").hidden=true;$("comparison-details").hidden=true;$("single-details").hidden=false;
 const box=$("single-details");box.replaceChildren();
 const dl=elem("dl",undefined,"single-facts");
 for(const [key,val] of singleFacts(r)){const dt=elem("dt",key),dd=elem("dd",val);dd.dir="auto";dl.append(dt,dd);}
 box.append(dl);
 if(!findings.length)box.append(elem("p",q[14],"fine"));
 for(const f of findings){const card=elem("article",undefined,"review-finding");card.append(elem("h4",f.title),elem("p",f.next_step));box.append(card);}
 }

 function showResult() {
  resultPanel.hidden = false;
  message.textContent = a[32];
  resultTitle.focus({preventScroll: true});
  resultPanel.scrollIntoView({block: "start", behavior: "instant"});
 }

 function showError(text) {
  clearResult();
  message.textContent = text;
  message.dataset.error = "true";
  message.focus({preventScroll: true});
  message.scrollIntoView({block: "nearest", behavior: "instant"});
 }

 function downloadReport(content, type, filename) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = elem("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
 }

 function reportAsText() {
  const lines = ["Atelance Verify", resultTitle.textContent, ""];
  if (result.example) lines.push(a[20], "");
  if (result.source === "single") {
   for (const [label, value] of singleFacts(result.file)) lines.push(`${label}: ${value}`);
  } else {
   lines.push(`${a[13]}: ${number.format(result.changes.length)}`);
   lines.push(`${a[14]}: ${number.format(result.findings.length)}`);
   if (result.source === "folder") lines.push(`${a[23]}: ${number.format(result.excluded_files)}`);
   for (const row of result.changes) {
    lines.push(`${statusLabel(row.status, result.source)}  ${E.visible(row.path)}`);
   }
   if (!result.changes.length) {
    const emptyMessage = result.source === "git" ? copy.unchangedGit : copy.unchangedFiles;
    if (emptyMessage) lines.push(emptyMessage);
   }
  }
  for (const finding of result.findings) {
   lines.push("", finding.title, finding.next_step);
   for (const path of finding.paths || []) lines.push(`- ${E.visible(path)}`);
  }
  if(result.code_review)lines.push("",...evidenceLines(result.code_review));
  lines.push("", a[16]);
  return lines.join("\r\n") + "\r\n";
 }
 async function hashBytes(bytes){const hash=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");}
 async function digest(file) {
  return hashBytes(await file.arrayBuffer());
 }

 const pickerFeedback = new Map(pickers.map(input => [input, addPickerFeedback(input)]));
 for (const input of pickers) {
  pickerFeedback.get(input)();
  input.addEventListener("change", () => {
   if (!hasGitSourceSwitch && input === gitFile && gitFile.files.length) gitText.value = "";
   pickerFeedback.get(input)();
   inputChanged();
   if ((mode === "single" && input === singleFile) ||
       (mode === "git" && input === gitFile && (!hasGitSourceSwitch || gitSource === "file"))) {
    runReview();
   }
  });
 }

 gitText.addEventListener("input", () => {
  if (!hasGitSourceSwitch) {
   gitFile.value = "";
   pickerFeedback.get(gitFile)();
  }
  inputChanged();
 });

 for (const name of modeNames) $(`mode-${name}`).addEventListener("click", () => setMode(name));
 if (hasGitSourceSwitch) {
  for (const name of ["file", "text"]) {
   $(`git-source-${name}`).addEventListener("click", () => {
    if (!busy && name !== gitSource) setGitSource(name);
   });
  }
 }

 const copyCommand = $("copy-git-command");
 const gitCommand = $("git-status-command");
 if (copyCommand && gitCommand) {
  copyCommand.addEventListener("click", async () => {
   let status;
   try {
    await navigator.clipboard.writeText(gitCommand.textContent.trim());
    status = copy.commandCopied;
   } catch {
    status = copy.copyFailed;
   }
   if (mode === "git" && !busy) message.textContent = status;
  });
 }

 resultTitle.tabIndex = -1;
 message.tabIndex = -1;
 run.setAttribute("aria-describedby", [run.getAttribute("aria-describedby"), message.id].filter(Boolean).join(" "));

 async function runReview() {
  if (busy || missingInput()) return;
  clearResult();
  lock(true);
  message.textContent = a[17];

  try {
   if (mode === "single") {
    const data = await E.inspect(singleFile.files[0], hashBytes, bytes => new TextDecoder("utf-8", {fatal: true}).decode(bytes));
    renderSingle(data);
    renderEvidence(data.code_review,$("single-details"));
   } else if (mode === "files" || mode === "folder") {
    const prefix = mode === "files" ? "files" : "folder";
    const before = Array.from($(`${prefix}-old`).files);
    const after = Array.from($(`${prefix}-new`).files);
    const data = await E.compare(before, after, digest, mode);
    render(data.changes, mode, false, data.excluded);
     const review=await E.verifyChanges(before,after,data.changes,mode,expectedScope());
     renderEvidence(review,$("finding-list"));
     $("finding-count").textContent=String(result.findings.length+review.findings.length);
   } else {
    const file = hasGitSourceSwitch && gitSource === "text" ? null : gitFile.files[0];
    if (file && file.size > E.BYTES) throw Error("limit");
    let input = gitText.value;
    if (file) {
     const bytes = await file.arrayBuffer().catch(() => { throw Error("unreadable"); });
     input = new TextDecoder("utf-8", {fatal: true}).decode(bytes);
    }
    const changes = file && !input.trim() ? [] : E.parse(input);
    const importedExample = input.trimStart().startsWith("{") && JSON.parse(input).example === true;
    render(changes, "git", importedExample);
   }
  } catch (error) {
   const readErrors = {single: q[15], files: b[5], folder: copy.folderError, git: copy.gitError};
   const limits = {single: copy.singleLimit, git: copy.gitLimit};
   const help = error?.message === "limit" ? limits[mode] || a[19] :
    error?.message === "unreadable" ? q[15] : readErrors[mode];
   showError(help);
  } finally {
   lock(false);
  }

  if (result) showResult();
 }

 run.addEventListener("click", runReview);

 $("try-example").addEventListener("click", () => {
  if (busy) return;
  setMode("git");
  const example = " M src/checkout.ts\n D tests/checkout.test.ts\n M package.json\n?? docs/notes.md\n";
  render(E.parse(example), "git", true);
  showResult();
 });

 $("clear-review").addEventListener("click", () => {
  if (busy) return;
  for (const input of pickers) {
   input.value = "";
   pickerFeedback.get(input)();
  }
  gitText.value = "";
  scopeInput.value = "";
  inputChanged();
 });
 $("save-report").addEventListener("click", () => {
  if (result) downloadReport(JSON.stringify(result, null, 2) + "\n", "application/json", "verify-review.json");
 });
 readableDownload?.addEventListener("click", () => {
  if (result) downloadReport("\uFEFF" + reportAsText(), "text/plain;charset=utf-8", "verify-rapor.txt");
 });
 setMode("single");controls.hidden=false;
})();
