/* Apache-2.0 | Atelance Verify */
"use strict";
const locales={"en":["Start review","Compare folders","Review Git changes","Choose an earlier and a newer copy of your project. Files are compared locally; nothing is uploaded.","Earlier folder","Newer folder","Paste Git status output or choose a Verify JSON / raw status file. Run this command in your project folder:","Git status or JSON","Choose a file (optional)","Review now","Try an example","Clear","Download JSON","Changed paths","Items to check","No items found by these checks. This does not prove the code is correct.","Tests were not run. Code correctness and security are not verified.","Reviewing…","Could not read the input. Check the format and select two non-empty folders for a folder comparison. Quoted Git paths require a JSON or NUL-separated file.","Input too large: up to 10,000 paths, 512 MiB across file sets or folders, 8 MiB status input.","Example data, not your project.","Folder comparison","Git status review","Excluded files (.git and node_modules)","Added","Removed","Modified","File path","Status","Folder comparison checks file bytes, not Git history or code quality. Empty directories are not compared. Requires a browser that supports folder selection. Git mode uses the supplied list only.","No account. No API key. Your files stay in your browser.","Browser tool v1.0.0 · CLI v0.2.0","Report ready.","JavaScript is required for the browser review. The command-line tool below works without it."],"tr":["İncelemeyi başlat","Klasörleri karşılaştır","Git durumunu incele","Eski ve yeni proje klasörlerini seç. Dosyaların tarayıcında kalır.","Eski klasör","Yeni klasör","Komutu proje klasöründe çalıştır. Çıktıyı yapıştır veya Git çıktısını ya da Verify raporunu dosyadan aç.","Git çıktısı veya Verify raporu","Dosya seç","İncele","Örnek raporu gör","Seçimleri temizle","Raporu indir (JSON)","Değişen dosyalar","Kontrol önerileri","Kontrol önerisi yok.","Testler çalıştırılmadı. Kodun doğruluğu ve güvenliği kontrol edilmedi.","Rapor hazırlanıyor…","İnceleme tamamlanamadı. Seçtiğin dosyaları, klasörleri veya Git çıktısını kontrol et.","Toplu karşılaştırma sınırı 10.000 dosya yolu ve toplam 512 MiB. Git çıktısının boyutu en fazla 8 MiB olabilir.","Bu rapor örnek verilerle hazırlandı.","Klasör farkları","Git durum raporu","Atlanan dosyalar (.git ve node_modules)","Eklendi","Silindi","Değişti","İlgili dosyalar","Durum","Klasör karşılaştırması dosya içeriklerini karşılaştırır ve boş klasörleri atlar. Klasör seçebilen bir tarayıcı kullan. Git raporu, verdiğin durum listesini kullanır.","Dosyaların tarayıcında kalır. Hesap veya API anahtarı gerekmez.","Tarayıcı aracı v1.0.0 · Komut satırı v0.2.0","Rapor hazır.","Tarayıcıda incelemek için JavaScript’i aç. Komut satırı aracını da kullanabilirsin."],"de":["Prüfung starten","Ordner vergleichen","Git-Änderungen prüfen","Wählen Sie eine ältere und eine neuere Kopie Ihres Projekts. Dateien werden lokal verglichen; nichts wird hochgeladen.","Älterer Ordner","Neuerer Ordner","Fügen Sie die Git-Statusausgabe ein oder wählen Sie eine Verify-JSON- oder rohe Statusdatei. Führen Sie diesen Befehl im Projektordner aus:","Git-Status oder JSON","Datei wählen (optional)","Jetzt prüfen","Beispiel testen","Leeren","JSON herunterladen","Geänderte Pfade","Prüfpunkte","Keine Hinweise gefunden. Das beweist nicht, dass der Code korrekt ist.","Tests wurden nicht ausgeführt. Korrektheit und Sicherheit sind nicht bestätigt.","Prüfung läuft…","Eingabe nicht lesbar. Prüfen Sie das Format oder wählen Sie zwei nicht leere Ordner. Git-Pfade in Anführungszeichen benötigen JSON oder eine NUL-getrennte Datei.","Zu groß: maximal 10.000 Pfade, 512 MiB für Dateigruppen oder Ordner insgesamt, 8 MiB Statuseingabe.","Beispieldaten, nicht Ihr Projekt.","Ordnervergleich","Git-Statusprüfung","Ausgeschlossene Dateien (.git und node_modules)","Hinzugefügt","Gelöscht","Geändert","Dateipfad","Status","Der Ordnervergleich prüft Dateiinhalte auf Unterschiede, nicht Git-Historie oder Codequalität. Leere Ordner werden nicht verglichen. Der Browser muss Ordnerauswahl unterstützen. Der Git-Modus nutzt nur die bereitgestellte Liste.","Kein Konto, kein API-Schlüssel. Ihre Dateien bleiben im Browser.","Browser-Tool v1.0.0 · Kommandozeile v0.2.0","Bericht fertig.","Die Browserprüfung benötigt JavaScript. Das Kommandozeilen-Tool unten funktioniert ohne JavaScript."],"fr":["Lancer la revue","Comparer des dossiers","Examiner les changements Git","Choisissez une ancienne et une nouvelle copie du projet. Les fichiers sont comparés localement, sans envoi.","Ancien dossier","Nouveau dossier","Collez la sortie Git status ou choisissez un fichier JSON Verify ou un fichier de statut brut. Lancez cette commande dans le dossier du projet :","Statut Git ou JSON","Choisir un fichier (facultatif)","Examiner","Essayer un exemple","Effacer","Télécharger le JSON","Chemins modifiés","Points à vérifier","Aucun point détecté. Cela ne prouve pas que le code est correct.","Tests non exécutés. La validité et la sécurité du code ne sont pas vérifiées.","Examen en cours…","Entrée illisible. Vérifiez le format ou choisissez deux dossiers non vides. Les chemins Git entre guillemets nécessitent un JSON ou un fichier séparé par NUL.","Trop volumineux : 10 000 chemins, 512 Mio pour les groupes ou dossiers, 8 Mio pour le statut.","Données d’exemple, pas votre projet.","Comparaison de dossiers","Revue du statut Git","Fichiers exclus (.git et node_modules)","Ajouté","Supprimé","Modifié","Chemin du fichier","Statut","La comparaison détecte les différences de contenu, pas la qualité du code ni l’historique Git. Les dossiers vides sont ignorés. Le navigateur doit permettre de choisir des dossiers. Le mode Git utilise uniquement la liste fournie.","Sans compte ni clé API. Vos fichiers restent dans le navigateur.","Outil web v1.0.0 · Ligne de commande v0.2.0","Rapport prêt.","JavaScript est nécessaire à la revue web. L’outil en ligne de commande ci-dessous fonctionne sans JavaScript."],"es":["Iniciar revisión","Comparar carpetas","Revisar cambios de Git","Elija una copia anterior y otra nueva del proyecto. Los archivos se comparan localmente; no se envían.","Carpeta anterior","Carpeta nueva","Pegue la salida de Git status o seleccione un JSON de Verify o un archivo de estado sin procesar. Ejecute este comando en la carpeta del proyecto:","Estado de Git o JSON","Elegir archivo (opcional)","Revisar ahora","Probar un ejemplo","Limpiar","Descargar JSON","Rutas modificadas","Puntos que revisar","No se encontraron puntos. Esto no demuestra que el código sea correcto.","No se ejecutaron pruebas. No se verificó la corrección ni la seguridad del código.","Revisando…","No se pudo leer la entrada. Revise el formato o elija dos carpetas no vacías. Las rutas Git entre comillas requieren JSON o un archivo separado por NUL.","Entrada demasiado grande: 10 000 rutas, 512 MiB entre grupos o carpetas, 8 MiB de estado.","Datos de ejemplo, no su proyecto.","Comparación de carpetas","Revisión del estado de Git","Archivos excluidos (.git y node_modules)","Añadido","Eliminado","Modificado","Ruta del archivo","Estado","La comparación detecta diferencias de contenido, no la calidad del código ni el historial de Git. No compara carpetas vacías. El navegador debe admitir la selección de carpetas. El modo Git usa solo la lista facilitada.","Sin cuenta ni clave API. Sus archivos permanecen en el navegador.","Herramienta web v1.0.0 · Línea de comandos v0.2.0","Informe listo.","La revisión web requiere JavaScript. La herramienta de línea de comandos funciona sin él."],"zh":["开始审查","比较文件夹","审查 Git 更改","选择项目的旧版本和新版本文件夹。文件仅在本地比较，不会上传。","旧文件夹","新文件夹","粘贴 Git 状态输出，或选择 Verify JSON 文件或原始状态文件。在项目文件夹中运行以下命令：","Git 状态或 JSON","选择文件（可选）","立即审查","试用示例","清空","下载 JSON","已更改的路径","待检查事项","未发现待检查事项。这不能证明代码正确。","尚未运行测试，代码的正确性和安全性未得到验证。","正在审查…","无法读取输入。请检查格式或选择两个非空文件夹。带引号的 Git 路径需要 JSON 或以 NUL 分隔的文件。","输入过大：最多 10,000 个路径，文件组或文件夹合计 512 MiB，状态输入 8 MiB。","示例数据，不是您的项目。","文件夹比较","Git 状态审查","已排除的文件（.git 和 node_modules）","新增","删除","修改","文件路径","状态","文件夹比较检查文件内容是否不同，不检查 Git 历史或代码质量。不比较空文件夹。浏览器必须支持文件夹选择。Git 模式仅使用提供的列表。","无需账户或 API 密钥。您的文件保留在浏览器内。","网页工具 v1.0.0 · 命令行 v0.2.0","报告已生成。","网页审查需要 JavaScript。下方命令行工具无需 JavaScript。"],"ar":["ابدأ المراجعة","قارن المجلدات","راجع تغييرات Git","اختر نسخة قديمة ونسخة جديدة من مشروعك. تُقارن الملفات محلياً ولا تُرفع إلى الخادم.","المجلد القديم","المجلد الجديد","الصق مخرجات حالة Git أو اختر ملف JSON من Verify أو ملف حالة خاماً. نفّذ هذا الأمر في مجلد المشروع:","حالة Git أو JSON","اختر ملفاً (اختياري)","راجع الآن","جرّب مثالاً","مسح","تنزيل JSON","المسارات المتغيرة","نقاط للتحقق","لم تظهر ملاحظات في هذه الفحوص. هذا لا يثبت صحة الشيفرة.","لم تُشغّل الاختبارات. لم يتم التحقق من صحة الشيفرة أو أمانها.","جارٍ المراجعة…","تعذّرت قراءة المدخلات. تحقق من الصيغة أو اختر مجلدين غير فارغين. تحتاج مسارات Git المحاطة بعلامات اقتباس إلى JSON أو ملف مفصول بـ NUL.","المدخلات كبيرة جداً: 10,000 مسار، 512 MiB لمجموعات الملفات أو المجلدات إجمالًا، 8 MiB لمدخلات الحالة.","بيانات نموذجية، وليست مشروعك.","مقارنة المجلدات","مراجعة حالة Git","الملفات المستبعدة (.git وnode_modules)","أُضيف","حُذف","تغيّر","مسار الملف","الحالة","تقارن الأداة محتوى الملفات للكشف عن الاختلافات، لا سجل Git أو جودة الشيفرة. لا تُقارن المجلدات الفارغة. يجب أن يدعم المتصفح اختيار المجلدات. يستخدم وضع Git القائمة المقدّمة فقط.","لا حساب ولا مفتاح API. تبقى ملفاتك في متصفحك.","أداة الويب v1.0.0 · سطر الأوامر v0.2.0","التقرير جاهز.","تتطلب المراجعة في المتصفح JavaScript. تعمل أداة سطر الأوامر أدناه من دونها."]};
const translations={"en":[["Git conflict","Resolve the conflict before committing."],["Test file removed","Check why the test was removed."],["Potentially sensitive path changed","Check configuration, access rules and secrets locally."],["Dependency file changed","Review the dependency changes and licenses."],["Only a lockfile changed","Check whether indirect dependency changes are expected."],["Code changed without detected test changes","Check existing test coverage and run relevant tests."],["Staged and unstaged changes","Review both versions of the file."],["Test file changed","Review the test and run it independently."],["New untracked files","Decide whether to add or ignore these files."]],"tr":[["Birleştirme çakışması","Commit oluşturmadan önce çakışmayı çöz."],["Test dosyası silindi","Silinen testin hâlâ gerekli olup olmadığına bak."],["Dosya gizli bilgi içerebilir","Gizli bilgileri, erişim kurallarını ve ayarları kendi cihazında kontrol et."],["Bağımlılık dosyası değişti","Paket değişikliklerini ve lisanslarını kontrol et."],["Bağımlılık kilit dosyası değişti","Paket listesinde değişiklik görünmüyor. Kilit dosyasındaki değişiklikleri kontrol et."],["Kod değişti, test değişikliği görünmüyor","İlgili testleri çalıştır. Yeni bir test gerekip gerekmediğine bak."],["Dosyanın bazı değişiklikleri commit için hazırlandı","Commit’e girecek değişiklikleri ve çalışma klasöründeki son değişiklikleri incele."],["Test dosyası değişti","Değişen testi incele ve çalıştır."],["Git’in izlemediği yeni dosyalar","Git’e ekleyeceğin ve yok sayacağın dosyaları belirle."]],"de":[["Git-Konflikt","Lösen Sie den Konflikt vor dem Commit."],["Testdatei gelöscht","Prüfen Sie, warum der Test entfernt wurde."],["Potenziell sensibler Pfad geändert","Prüfen Sie Konfiguration, Zugriffsregeln und Geheimnisse lokal."],["Abhängigkeitsdatei geändert","Prüfen Sie Abhängigkeiten und Lizenzen."],["Nur Lockdatei geändert","Prüfen Sie, ob indirekte Abhängigkeitsänderungen erwartet sind."],["Code geändert, keine Teständerung erkannt","Prüfen Sie die Testabdeckung und führen Sie relevante Tests aus."],["Vorgemerkte und nicht vorgemerkte Änderungen","Prüfen Sie beide Dateiversionen."],["Testdatei geändert","Prüfen Sie den Test und führen Sie ihn separat aus."],["Neue nicht erfasste Dateien","Entscheiden Sie, ob diese Dateien hinzugefügt oder ignoriert werden sollen."]],"fr":[["Conflit Git","Résolvez le conflit avant le commit."],["Fichier de test supprimé","Vérifiez pourquoi le test a été supprimé."],["Chemin potentiellement sensible modifié","Vérifiez localement la configuration, les accès et les secrets."],["Fichier de dépendances modifié","Vérifiez les dépendances et les licences."],["Seul le fichier de verrouillage a changé","Vérifiez si les changements de dépendances indirectes sont attendus."],["Code modifié sans changement de test détecté","Vérifiez la couverture et lancez les tests pertinents."],["Changements indexés et non indexés","Examinez les deux versions du fichier."],["Fichier de test modifié","Examinez le test et exécutez-le séparément."],["Nouveaux fichiers non suivis","Décidez de les ajouter ou de les ignorer."]],"es":[["Conflicto de Git","Resuelva el conflicto antes del commit."],["Archivo de prueba eliminado","Compruebe por qué se eliminó la prueba."],["Ruta potencialmente sensible modificada","Revise la configuración, los permisos y los secretos localmente."],["Archivo de dependencias modificado","Revise las dependencias y sus licencias."],["Solo cambió el archivo de bloqueo","Compruebe si se esperaban cambios de dependencias indirectas."],["Código modificado sin cambios de pruebas detectados","Revise la cobertura y ejecute las pruebas pertinentes."],["Cambios preparados y no preparados","Revise ambas versiones del archivo."],["Archivo de prueba modificado","Revise la prueba y ejecútela por separado."],["Archivos nuevos sin seguimiento","Decida si debe añadirlos o ignorarlos."]],"zh":[["Git 冲突","请在提交前解决冲突。"],["测试文件已删除","检查删除测试的原因。"],["可能敏感的路径已更改","在本地检查配置、访问规则和机密信息。"],["依赖文件已更改","检查依赖更改和许可证。"],["仅锁定文件发生更改","确认间接依赖更改是否符合预期。"],["代码已更改，但未检测到测试更改","检查现有测试覆盖率，并运行相关测试。"],["同时存在已暂存和未暂存的更改","检查文件的两个版本。"],["测试文件已更改","检查测试并单独运行。"],["新的未跟踪文件","决定添加还是忽略这些文件。"]],"ar":[["تعارض Git","حلّ التعارض قبل حفظ التغييرات."],["حُذف ملف اختبار","تحقق من سبب حذف الاختبار."],["تغيّر مسار قد يكون حساساً","راجع الإعدادات والصلاحيات والأسرار محلياً."],["تغيّر ملف التبعيات","راجع التغييرات في التبعيات وتراخيصها."],["تغيّر ملف القفل فقط","تحقق مما إذا كانت تغييرات التبعيات غير المباشرة متوقعة."],["تغيّرت الشيفرة ولم تُرصد تغييرات في الاختبارات","تحقق من تغطية الاختبارات وشغّل الاختبارات المناسبة."],["تغييرات مجهّزة وغير مجهّزة للحفظ","راجع نسختي الملف."],["تغيّر ملف اختبار","راجع الاختبار وشغّله بشكل مستقل."],["ملفات جديدة غير متتبّعة","حدد ما إذا كنت ستضيف هذه الملفات أم تتجاهلها."]]};
const ids=["conflict","test_removed","sensitive","manifest","lock_only","no_test_change","partial","test_changed","untracked"];
const fileCopy={"en":["Compare files","Select any file type. Choose the earlier and newer files to compare. Multiple files are matched by name; use folder mode to preserve subfolders. ZIP files are compared as files, not extracted.","Earlier files","Newer files","File comparison","Select at least one file on each side. Duplicate file names are not supported in file mode.","Choose a Git status or Verify JSON file (any extension). Other file contents cannot be read as Git status.","Compare files or folders to see changes. For Git-specific checks, choose Git review."],"tr":["Dosyaları karşılaştır","Eski ve yeni dosyaları seç. Verify aynı adlı dosyaları eşleştirir. Alt klasörleri de karşılaştırmak için “Klasör farkları”nı seç.","Eski dosyalar","Yeni dosyalar","Dosya farkları","Dosyalar karşılaştırılamadı. Bir tarafta aynı ada sahip dosyalar varsa bunlardan birini seçip yeniden dene.","Git çıktısını veya Verify raporunu dosyadan aç.","Sürümler arasındaki farkı görmek için dosyaları veya klasörleri karşılaştır. Projendeki Git değişiklikleri için “Git durumu”nu seç."],"de":["Dateien vergleichen","Wählen Sie beliebige Dateitypen. Wählen Sie ältere und neuere Dateien. Mehrere Dateien werden nach Namen zugeordnet; für Unterordner nutzen Sie den Ordnermodus. ZIP-Dateien werden nicht entpackt.","Ältere Dateien","Neuere Dateien","Dateivergleich","Wählen Sie auf beiden Seiten mindestens eine Datei. Doppelte Dateinamen sind nicht möglich.","Wählen Sie eine Git-Status- oder Verify-JSON-Datei (beliebige Endung). Andere Inhalte sind kein Git-Status.","Vergleichen Sie Dateien oder Ordner. Für Git-spezifische Prüfungen wählen Sie Git."],"fr":["Comparer des fichiers","Choisissez tout type de fichier. Sélectionnez les anciennes et nouvelles versions. Les fichiers sont associés par nom ; utilisez le mode dossiers pour conserver les sous-dossiers. Les ZIP ne sont pas décompressés.","Anciens fichiers","Nouveaux fichiers","Comparaison de fichiers","Choisissez au moins un fichier de chaque côté. Les noms en double ne sont pas acceptés.","Choisissez un fichier de statut Git ou JSON Verify (toute extension). Les autres contenus ne sont pas des statuts Git.","Comparez des fichiers ou des dossiers. Pour les vérifications propres à Git, choisissez le mode Git."],"es":["Comparar archivos","Seleccione cualquier tipo de archivo. Elija las versiones anteriores y nuevas. Los archivos se emparejan por nombre; use carpetas para conservar subcarpetas. Los ZIP no se descomprimen.","Archivos anteriores","Archivos nuevos","Comparación de archivos","Seleccione al menos un archivo en cada lado. No se admiten nombres duplicados.","Elija un archivo de estado Git o JSON de Verify (cualquier extensión). Otros contenidos no son estados Git.","Compare archivos o carpetas. Para las comprobaciones específicas de Git, elija el modo Git."],"zh":["比较文件","可选择任意文件类型。请选择旧文件和新文件。多个文件按名称匹配；如需保留子文件夹，请使用文件夹模式。ZIP 文件不会解压。","旧文件","新文件","文件比较","请在两侧各选择至少一个文件。文件模式不支持重复文件名。","选择 Git 状态文件或 Verify JSON 文件（不限扩展名）。其他文件内容不能作为 Git 状态读取。","比较文件或文件夹以查看更改。如需 Git 专用检查，请选择 Git 模式。"],"ar":["قارن الملفات","اختر أي نوع من الملفات. حدّد الملفات القديمة والجديدة للمقارنة. تُطابق الملفات حسب الاسم؛ استخدم وضع المجلدات للحفاظ على المجلدات الفرعية. لا تُفك ملفات ZIP.","الملفات القديمة","الملفات الجديدة","مقارنة الملفات","اختر ملفاً واحداً على الأقل في كل جانب. لا تُقبل أسماء الملفات المكررة.","اختر ملف حالة Git أو JSON من Verify (أي امتداد). لا يمكن قراءة المحتويات الأخرى كحالة Git.","قارن الملفات أو المجلدات لمعرفة التغييرات. اختر وضع Git للفحوص الخاصة به."]};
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
 const lang=document.documentElement.lang.split("-")[0],a=locales[lang]||locales.en, f=translations[lang]||translations.en, b=fileCopy[lang]||fileCopy.en, E=VerifyEngine;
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
 const search = $("search");
 const statusFilter = $("status-filter");
 const expected = $("expected");
 const match = $("match");
 const copyHash = $("copy-hash");
 FileReport.init();
 const actionsRow = run.parentElement;
 const downloads = resultPanel.querySelector(".review-result-downloads");
 const comparisonTop = resultPanel.querySelector(".review-result-top");
 const warning = resultPanel.querySelector(".notice:not(#example-notice)");
 const comparisonWarning = warning.textContent.trim();
 const copyText = copyHash.querySelector(".copy-label");
 const copyLabel = copyText.textContent;
 const clear = $("clear-review");
 const clearLabel = clear.textContent;
 const progress = document.createElement("progress");
 progress.id = "progress";
 progress.setAttribute("aria-hidden", "true");
 progress.hidden = true;
 $("single-panel").append(progress);
 let inspection;
 let comparing = false;
 const versionDetails = elem("div");
 versionDetails.id = "version-details";
 versionDetails.hidden = true;
 versionDetails.setAttribute("aria-labelledby", "result-title");
 $("single-details").after(versionDetails);
 const versionInputs = VersionReport.setup({
   changed: inputChanged,
   demo: openExample,
   swapFiles() {
     const old = $("files-old"), fresh = $("files-new");
     [old.files, fresh.files] = [fresh.files, old.files];
     pickerFeedback.get(old)();
     pickerFeedback.get(fresh)();
   },
 });
 const number = new Intl.NumberFormat(formCopy[lang] ? lang : "en", {maximumFractionDigits: 1});
 const lockable = [...pickers, ...versionInputs.controls, gitText, ...modeNames.map(value => $(`mode-${value}`)),
  ...["open-file", "try-example", "clear-review", "save-report", "save-readable-report", "git-source-text", "git-source-file", "copy-git-command"].map($).filter(Boolean)];
 let mode = "single";
 let gitSource = "text";
 let busy = false;
 let result = null;

 function missingInput() {
  if (mode === "single") return singleFile.files.length ? "" : FileReport.prompt;
  if (mode === "files" && versionInputs.isText()) return versionInputs.missing();
  if (mode === "files") return $("files-old").files.length && $("files-new").files.length ? "" : copy.missingFiles;
  if (mode === "folder") return $("folder-old").files.length && $("folder-new").files.length ? "" : copy.missingFolders;
  if (gitSource === "file") return gitFile.files.length ? "" : (copy.missingGitFile || copy.missingGit);
  return /\S/.test(gitText.value) ? "" : (copy.missingGitText || copy.missingGit);
 }

 function updateAction(missing = missingInput()) {
  const automatic = mode === "single" || (mode === "git" && gitSource === "file");
  run.hidden = result?.source === "pair" || (automatic && Boolean(missing || result || busy));
  clear.hidden = !result && !busy && !pickers.some(input => input.files.length) && !gitText.value && !versionInputs.hasText();
  run.disabled = busy || Boolean(missing);
  run.textContent = busy ? a[17] : mode === "files" && versionInputs.isText() ? VersionReport.t.compareText : actions[mode];
  if (!busy) versionInputs.refresh();
 }

 function lock(flag) {
   busy = flag;
   controls.dataset.busy = String(flag);
   for (const input of lockable) input.disabled = flag;
   const canCancel = flag && mode !== "git";
   clear.textContent = canCancel ? FileReport.cancel : clearLabel;
   if (canCancel) clear.disabled = false;
   if (!flag) progress.hidden = true;
   updateAction();
 }

 function clearResult() {
   if (result?.example) FileReport.syncExample(null);
   result = null;
   filtered = [];
   versions = null;
   resultPanel.hidden = true;
   $("single-details").replaceChildren();
   $("version-heading")?.remove();
   versionDetails.replaceChildren();
   versionDetails.hidden = true;
   $("checksum").hidden = true;
   expected.value = search.value = match.textContent = "";
   copyText.textContent = copyLabel;
   $("fingerprint").textContent = "";
   $("new-file").hidden = true;
   if (["single", "pair"].includes(controls.dataset.report)) {
     controls.append(resultPanel);
     comparisonTop.append(downloads);
     warning.textContent = comparisonWarning;
   }
   delete controls.dataset.report;
   delete match.dataset.state;
   statusFilter.length = 1;
   $("matches").textContent = "";
   message.textContent = "";
   message.removeAttribute("data-error");
   $("finding-list").replaceChildren();
   $("changed-list").replaceChildren();
 }
 function inputChanged() {
  clearResult();
  const missing = missingInput();
  updateAction(missing);
  message.textContent = missing && !run.hidden ? missing : "";
 }

 function setMode(value) {
  if (busy) return;
  mode = value;
  for (const name of modeNames) {
   $(`mode-${name}`).setAttribute("aria-pressed", String(name === mode));
   $(`${name}-panel`).hidden = name !== mode;
  }
  inputChanged();
 }

 function setGitSource(value) {
  gitSource = value;
  for (const name of ["text", "file"]) {
    $(`git-source-${name}`).setAttribute("aria-pressed", String(name === value));
    $(`git-${name}-panel`).hidden = name !== value;
  }
  inputChanged();
 }

 function formatSize(bytes) {
  if (bytes >= 1024 ** 4) return number.format(bytes / 1024 ** 4) + " TiB";
  if (bytes >= 1024 ** 3) return number.format(bytes / 1024 ** 3) + " GiB";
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
  const rows=E.validate(changes),findings=E.analyze(rows,source);result={schema_version:source==="git"?1:source==="files"?"verify-files-1":"verify-folder-1",version:"1.5.0",language:lang,source,example,test_status:"not_run",excluded_files:excluded,changes:rows,findings:findings.map(x=>({id:x.id,paths:x.paths,title:f[ids.indexOf(x.id)][0],next_step:f[ids.indexOf(x.id)][1]}))};
  $("result-title").textContent=source==="files"?b[4]:source==="folder"?a[21]:a[22];$("example-notice").hidden=!example;$("changed-count").textContent=String(rows.length);$("finding-count").textContent=String(findings.length);$("excluded-count").textContent=source==="folder"?a[23]+": "+excluded:"";
  const list=document.createDocumentFragment();
  const emptyMessage = source === "git" ? copy.unchangedGit : copy.unchangedFiles;
  if (!findings.length) list.append(elem("p", !rows.length && emptyMessage ? emptyMessage : a[15], "fine"));
  for (const finding of result.findings) {
   const card = elem("article", undefined, "review-finding");
   const detail = elem("details");
   const paths = elem("ul");
   // Large Git imports can have thousands of paths across several findings.
   // Create evidence nodes only while a finding is expanded.
   detail.addEventListener("toggle", () => {
    paths.replaceChildren();
    if (!detail.open) return;
    const items = document.createDocumentFragment();
    for (const path of finding.paths) {
     const li = elem("li");
     const code = elem("code", E.visible(path));
     code.dir = "ltr";
     li.append(code);
     items.append(li);
    }
    paths.append(items);
   });
   detail.append(elem("summary", a[27] + " · " + number.format(finding.paths.length)), paths);
   card.append(elem("h4", finding.title), elem("p", finding.next_step), detail);
   list.append(card);
  }
  $("finding-list").replaceChildren(list);
  $("filters").hidden = !rows.length;
  for (const status of new Set(rows.map(row => row.status))) {
   statusFilter.add(new Option(statusLabel(status, source), status));
  }
  filterChanges();
 }

 const labels = {
  en: ["Show changed lines", "Preview unavailable. Use readable UTF-8 text up to 256 KiB and 1,000 lines per file.", "Previous page", "Next page"],
  tr: ["Değişen satırları göster", "Önizleme açılamadı. Her dosya okunabilir UTF-8 metni olmalı ve 256 KiB ile 1.000 satırı geçmemeli.", "Önceki sayfa", "Sonraki sayfa"],
  de: ["Geänderte Zeilen anzeigen", "Keine Vorschau. Nur lesbarer UTF-8-Text bis 256 KiB und 1.000 Zeilen pro Datei.", "Vorige Seite", "Nächste Seite"],
  es: ["Mostrar líneas modificadas", "Vista previa no disponible. Usa texto UTF-8 legible de hasta 256 KiB y 1000 líneas por archivo.", "Página anterior", "Página siguiente"],
  fr: ["Voir les lignes modifiées", "Aperçu indisponible. Utilisez du texte UTF-8 lisible de 256 Kio et 1 000 lignes maximum par fichier.", "Page précédente", "Page suivante"],
  ar: ["عرض الأسطر المتغيرة", "المعاينة غير متاحة. استخدم نص UTF-8 قابلًا للقراءة بحجم أقصاه 256 KiB و1000 سطر لكل ملف.", "الصفحة السابقة", "الصفحة التالية"],
  zh: ["查看更改的行", "无法预览。请使用可读的 UTF-8 文本，每个文件最多 256 KiB 和 1000 行。", "上一页", "下一页"]
 }[lang];

 // Keep file handles out of the serializable report. Read contents only on demand.
 let versions = null;
 function indexVersions(files) {
  return new Map(files.map(file => [
   mode === "folder" ? file.webkitRelativePath.split("/").slice(1).join("/") : file.name, file
  ]));
 }

 function linePreview(path) {
  const panel = elem("details", undefined, "diff");
  const content = elem("div");
  const summary = elem("summary", labels[0]);
  panel.append(summary, content);
  panel.addEventListener("toggle", async () => {
   content.replaceChildren();
   if (!panel.open || !panel.isConnected) return;
   const output = elem("div", a[17]);
   output.setAttribute("role","status");
   content.append(output);
   try {
    const changes = await E.changedLines(versions[0].get(path), versions[1].get(path));
    if (!output.isConnected) return;
    const lines = document.createDocumentFragment();
    for (const {sign, line, text} of changes) {
     const row = elem("div", undefined, sign === "+" ? "added" : "deleted");
     const ending = text.match(/(\r\n|\r|\n)$/)?.[0] || "";
     const body = text.slice(0, text.length - ending.length);
     row.append(elem("span", sign + line), elem("code", E.visible(body)),
      elem("small", {"\r\n":"CRLF","\n":"LF","\r":"CR","":"EOF"}[ending]));
     lines.append(row);
    }
    output.dir = "ltr";
    output.replaceChildren(lines);
   } catch {
    output.textContent = labels[1];
   }
  });
  return panel;
 }

 // Render a bounded page of rows. Filtering and downloads always use the full report.
 const pageSize = 100;
 let filtered = [];
 let page = 0;
 const previous = elem("button", "‹", "button secondary");
 const next = elem("button", "›", "button secondary");
 previous.type = next.type = "button";
 $("filters").append(previous, next);
 previous.addEventListener("click", () => { page--; showPage(); });
 next.addEventListener("click", () => { page++; showPage(); });

 function showPage() {
  const start = page * pageSize;
  const end = Math.min(filtered.length, start + pageSize);
  const list = $("changed-list");
  const table = document.createDocumentFragment();
  for (const row of filtered.slice(start, end)) {
   const tr = elem("tr");
   const label = elem("td", statusLabel(row.status, result.source));
   if (result.source === "git") label.dir = "ltr";
   const cell = elem("td");
   const code = elem("code", E.visible(row.path));
   code.dir = "ltr";
   cell.append(code);
   if (versions && row.status === " M") cell.append(linePreview(row.path));
   tr.append(label, cell);
   table.append(tr);
  }
  list.replaceChildren(table);
  list.closest(".review-table-wrap").hidden = !filtered.length;
  list.closest(".review-table-wrap").scrollTop = 0;
  const count = number.format(filtered.length);
  const range = filtered.length > pageSize ? number.format(start+1) + "–" + number.format(end) + " / " : "";
  $("matches").textContent = range + count + (filtered.length === result.changes.length ? "" : " / " + number.format(result.changes.length));
  previous.hidden = next.hidden = filtered.length <= pageSize;
  previous.disabled = page === 0;
  next.disabled = end >= filtered.length;
  previous.setAttribute("aria-label", labels[2]);
  next.setAttribute("aria-label", labels[3]);
 }

 function filterChanges() {
  if (!result?.changes) return;
  const query = search.value.toLowerCase();
  filtered = result.changes.filter(row =>
   (!statusFilter.value || row.status === statusFilter.value) &&
   (!query || E.visible(row.path).toLowerCase().includes(query)));
  page = 0;
  showPage();
 }
 search.addEventListener("input", filterChanges);
 statusFilter.addEventListener("change", filterChanges);

 expected.addEventListener("input", () => {
  if (!result?.file) return;
  const value = expected.value.trim().toLowerCase();
  const state = !/^[0-9a-f]{64}$/.test(value) ? "invalid" :
   value === result.file.sha256 ? "match" : "mismatch";
  match.dataset.state = state;
  match.textContent = value ? match.dataset[state] : "";
 });
 // Fall back to selecting the visible text if clipboard access is restricted.
 function addCopyAction(button, getSource) {
  const label = button.querySelector(".copy-label") || button;
  const original = label.textContent;
  label.setAttribute("aria-live", "polite");
  let timer;
  button.addEventListener("click", async () => {
   const source = getSource();
   const current = result;
   if (!source) return;
   try {
    await navigator.clipboard.writeText(source.textContent.trim());
    if (!source.isConnected || (button === copyHash && current !== result)) return;
    label.textContent = controls.dataset.copied;
   } catch {
    if (!source.isConnected || (button === copyHash && current !== result)) return;
    window.getSelection().selectAllChildren(source);
    label.textContent = controls.dataset.failed;
   }
   clearTimeout(timer);
   timer = setTimeout(() => { label.textContent = original; }, 2400);
  });
 }
 addCopyAction(copyHash, () => $("fingerprint"));
 addCopyAction($("copy-cli"), () => $("start").querySelector(".command code"));
 addCopyAction($("copy-git-command"), () => $("git-status-command"));

 function statusLabel(status, source) {
  if (source === "git") return status.replace(/ /g, "·");
  return status === "A " ? a[24] : status === " D" ? a[25] : a[26];
 }

 async function readPdf(bytes, signal, collect, side) {
   const { inspectPdf } = await import("/pdf-lines.mjs?v=1.5.0");
   return inspectPdf(
     bytes,
     (page, total) => {
       progress.max = total;
       progress.value = page;
       progress.hidden = false;
       const prefix = collect ? (side ? VersionReport.t.after : VersionReport.t.before) + " · " : "";
       message.textContent = prefix + `${a[17]} ${FileReport.pageLabel} ${number.format(page)} / ${number.format(total)}`;
     },
     signal,
     collect,
   );
 }

 // The worker receives a structured clone of the File, not a buffer
 // containing all its bytes. Termination stops any in-flight slice read.
 async function readLarge(file, tryText, report, signal) {
   signal.throwIfAborted();
   if (!window.Worker) {
     const { inspectStream } = await import("/file-stream.mjs?v=1.5.0");
     return inspectStream(file, tryText, report, signal);
   }
   const worker = new Worker("/file-stream.mjs?v=1.5.0", { type: "module" });
   let cancel;
   try {
     return await new Promise((resolve, reject) => {
       cancel = () => reject(signal.reason);
       signal.addEventListener("abort", cancel, { once: true });
       worker.onerror = worker.onmessageerror = () => reject(Error("unreadable"));
       worker.onmessage = ({ data }) => {
         if (signal.aborted) return;
         if (data.error) reject(Error("unreadable"));
         else if (data.result) resolve(data.result);
         else report(data.progress);
       };
       worker.postMessage({ file, tryText });
     });
   } finally {
     signal.removeEventListener("abort", cancel);
     worker.terminate();
   }
 }

 const percentFormat = new Intl.NumberFormat(lang, { style: "percent" });
 function streamProgress(percent, side) {
   progress.max = 100;
   progress.value = percent;
   progress.hidden = false;
   // Keep the live region quieter than the visual indicator.
   const prefix = side == null ? "" : (side ? VersionReport.t.after : VersionReport.t.before) + " · ";
   const label = prefix + "SHA-256 · " + percentFormat.format(Math.floor(percent / 5) / 20);
   if (message.textContent !== label) message.textContent = label;
 }

 async function readText(bytes, isJson, signal) {
   if (bytes.length < 512 * 1024 || !window.Worker) return E.readText(bytes, isJson);
   const worker = new Worker("/text-worker.js?v=1.5.0");
   let timer;
   try {
     return await new Promise((resolve, reject) => {
       signal.addEventListener("abort", () => reject(signal.reason), { once: true });
       timer = setTimeout(() => reject(Error("unreadable")), 20000);
       worker.onmessage = ({ data }) => resolve(data);
       worker.onerror = () => reject(Error("unreadable"));
       worker.postMessage({ bytes, isJson }, [bytes.buffer]);
     });
   } finally {
     clearTimeout(timer);
     worker.terminate();
   }
 }

 // The browser cannot interrupt File.arrayBuffer() or a module download.
 // Release the UI immediately and let readers discard any pending data.
 async function inspectSelection(file, example, pair) {
   inspection = new AbortController();
   const { signal } = inspection;
   const cancel = new Promise((_, reject) => {
     signal.addEventListener("abort", () => reject(signal.reason), { once: true });
   });
   async function read() {
     if (pair) {
       const { compareVersions, describeEdit } = await import("/compare-versions.mjs?v=1.5.0");
       signal.throwIfAborted();
       let files;
       if (example) {
         const { exampleVersions } = await import("/demo-file.mjs?v=1.5.0");
         signal.throwIfAborted();
         files = exampleVersions(example, lang);
       } else {
         files = versionInputs.isText() ? versionInputs.asFiles() : [$("files-old").files[0], $("files-new").files[0]];
       }
       const data = await compareVersions(...files, {
         engine: E, hash: hashBytes, pdf: readPdf, readText, large: readLarge, onProgress: streamProgress, signal,
       });
       return { ...data, describeEdit };
     }
     if (example) {
       const { exampleFile } = await import("/demo-file.mjs?v=1.5.0");
       signal.throwIfAborted();
       file = exampleFile(example);
     }
     return E.inspect(file, hashBytes, undefined, {
       pdf: readPdf, text: readText, large: readLarge, progress: streamProgress, signal,
     });
   }
   try {
     return await Promise.race([read(), cancel]);
   } finally {
     inspection = null;
   }
 }

 function renderSingle({ findings: ids, ...file }, example) {
   const findings = ids.map((id) => FileReport.finding(id, file));
   result = {
     schema_version: "verify-single-2",
     version: "1.5.0",
     language: lang,
     source: "single",
     example: Boolean(example),
     test_status: "not_run",
     file,
     findings,
   };
   $("example-notice").hidden = $("comparison-details").hidden = true;
   $("new-file").hidden = $("single-details").hidden = false;
   FileReport.render(file, findings, formatSize, example);
   if (!example) VersionReport.compareFromSingle(chooseSecondFile);
   // Keep Tab order consistent with the simpler, single-document layout.
   actionsRow.before(resultPanel);
   $("checksum").after(downloads);
   warning.textContent = FileReport.notice;
 }

 function renderPair(data, example) {
   result = {
     schema_version: "verify-pair-1",
     version: "1.5.0",
     language: lang,
     source: "pair",
     example: Boolean(example),
     comparison: data.summary,
   };
   $("example-notice").hidden = $("comparison-details").hidden = $("single-details").hidden = true;
   versionDetails.hidden = false;
   VersionReport.render(data, {
     container: versionDetails,
     example,
     size: formatSize,
     copy: addCopyAction,
     describeEdit: data.describeEdit,
     previous: labels[2],
     next: labels[3],
     restart() {
       setMode("files");
       focusComparison();
     },
   });
   actionsRow.before(resultPanel);
   versionDetails.after(downloads);
   warning.textContent = VersionReport.t.privacy;
 }

 function focusComparison() {
   $(versionInputs.isText() ? "text-old" : "files-old").focus({ preventScroll: true });
   $("review").scrollIntoView({ block: "start", behavior: "instant" });
 }

 function showResult() {
   controls.dataset.report = result.source;
   $("checksum").hidden = result.source !== "single";
   clear.hidden = false;
   resultPanel.hidden = false;
   message.textContent = a[32];
   updateAction();
   resultTitle.focus({ preventScroll: true });
   const wide = matchMedia("(min-width: 861px)").matches;
   const target = ["single", "pair"].includes(result.source) && wide ? $("review") : resultPanel;
   target.scrollIntoView({ block: "start", behavior: "instant" });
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
  if (result.source === "pair") return VersionReport.asText(result.comparison, result.example);
  const lines = ["Atelance Verify", resultTitle.textContent, ""];
  if (result.example) lines.push(a[20], "");
  if (result.source === "single") {
   for (const [label, value] of FileReport.facts(result.file)) lines.push(`${label}: ${value}`);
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
  lines.push("", result.source === "single" ? FileReport.notice : a[16]);
  return lines.join("\r\n") + "\r\n";
 }
 async function hashBytes(bytes){const hash=await crypto.subtle.digest("SHA-256",bytes);return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,"0")).join("");}
 async function digest(file, signal) {
   signal.throwIfAborted();
   if (file.size > E.MAXFILE) return (await readLarge(file, false, streamProgress, signal)).sha256;
   const hash = await hashBytes(await file.arrayBuffer());
   signal.throwIfAborted();
   return hash;
 }

 // Keep accidental drops from replacing the app. Never treat directories as files.
 for (const event of ["dragover", "drop"]) {
  window.addEventListener(event, e => {
   if (e.dataTransfer.types.includes("Files")) e.preventDefault();
  });
 }
 for (const input of pickers) {
  const box = input.closest("label");
  const folder = input.hasAttribute("webkitdirectory");
  box.addEventListener("dragover", event => {
   if (!event.dataTransfer.types.includes("Files")) return;
   event.preventDefault();
   event.dataTransfer.dropEffect = busy || folder ? "none" : "copy";
   if (!busy && !folder) box.classList.add("over");
  });
  box.addEventListener("dragleave", event => {
   if (!box.contains(event.relatedTarget)) box.classList.remove("over");
  });
  box.addEventListener("drop", event => {
   event.preventDefault();
   box.classList.remove("over");
   if (busy || folder) return;
   const {items,files} = event.dataTransfer;
   if (!files.length || (!input.multiple && files.length !== 1) ||
       Array.from(items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
    message.textContent = controls.dataset.dropError;
    message.dataset.error = "true";
    return;
   }
   input.files = files;
   input.dispatchEvent(new Event("change"));
  });
 }

 // Keep the active selection (including a report in another mode) on
 // cancel. A fresh picker can also reopen the same file after it was edited.
 function chooseSingleFile() {
   if (busy) return;
   const picker = document.createElement("input");
   picker.type = "file";
   picker.addEventListener("change", () => {
     if (!picker.files.length || busy) return;
     singleFile.files = picker.files;
     singleFile.dispatchEvent(new Event("change"));
   }, { once: true });
   picker.click();
 }
 function chooseSecondFile() {
   const current = result;
   const picker = document.createElement("input");
   picker.type = "file";
   picker.addEventListener("change", () => {
     if (busy || result !== current || !picker.files.length) return;
     $("files-old").files = singleFile.files;
     $("files-new").files = picker.files;
     pickerFeedback.get($("files-old"))();
     pickerFeedback.get($("files-new"))();
     versionInputs.useFiles();
     setMode("files");
     runReview();
   }, { once: true });
   picker.click();
 }
 $("open-file").addEventListener("click", chooseSingleFile);
 const pickerFeedback = new Map(pickers.map(input => [input, addPickerFeedback(input)]));
 for (const input of pickers) {
  pickerFeedback.get(input)();
  input.addEventListener("change", () => {
   pickerFeedback.get(input)();
   if (input === singleFile && input.files.length && mode !== "single") setMode("single");
   else inputChanged();
   if ((mode === "single" && input === singleFile) ||
       (mode === "git" && input === gitFile && gitSource === "file")) {
    runReview();
   }
  });
 }

 function exceedsGitLimit(text) {
  return text.length > E.BYTES || new TextEncoder().encode(text).length > E.BYTES;
 }

 gitText.addEventListener("paste", event => {
  const pasted = event.clipboardData?.getData("text/plain");
  if (!pasted) return;
  const {value, selectionStart, selectionEnd} = gitText;
  const combined = value.slice(0, selectionStart) + pasted + value.slice(selectionEnd);
  // Reject oversized pastes before the browser lays out millions of characters.
  if (exceedsGitLimit(combined)) {
   event.preventDefault();
   showError(copy.gitLimit || a[19]);
   updateAction();
   gitText.focus({preventScroll:true});
  }
 });
 gitText.addEventListener("input", inputChanged);
 for (const name of modeNames) {
  $(`mode-${name}`).addEventListener("click", () => { if (mode !== name) setMode(name); });
 }
 for (const name of ["file", "text"]) {
  $(`git-source-${name}`).addEventListener("click", () => {
   if (!busy && name !== gitSource) setGitSource(name);
  });
 }

 resultTitle.tabIndex = -1;
 message.tabIndex = -1;
 run.setAttribute("aria-describedby", [run.getAttribute("aria-describedby"), message.id].filter(Boolean).join(" "));

 async function runReview(example = null) {
   if (busy || (!example && missingInput())) return;
   clearResult();
   comparing = mode === "files" && (Boolean(example) || versionInputs.isText() ||
     ($("files-old").files.length === 1 && $("files-new").files.length === 1));
   if (mode !== "git") $(mode + "-panel").append(progress);
   lock(true);
   message.textContent = a[17];

   try {
     if (mode === "single" || comparing) {
       // Make progress and cancellation reachable during long reads without
       // sending the viewport to the picker for an instant result.
       const showProgress = setTimeout(() => {
         $("review").scrollIntoView({ block: "nearest", behavior: "instant" });
       }, 280);
       const data = await inspectSelection(singleFile.files[0], example, comparing)
         .finally(() => clearTimeout(showProgress));
       if (comparing) renderPair(data, example);
       else renderSingle(data, example);
     } else if (mode === "files" || mode === "folder") {
       const prefix = mode === "files" ? "files" : "folder";
       const before = Array.from($(`${prefix}-old`).files);
       const after = Array.from($(`${prefix}-new`).files);
       inspection = new AbortController();
       const { signal } = inspection;
       const data = await E.compare(before, after, file => digest(file, signal), mode);
       signal.throwIfAborted();
       versions = [indexVersions(before), indexVersions(after)];
       render(data.changes, mode, false, data.excluded);
     } else {
       const file = gitSource === "text" ? null : gitFile.files[0];
       if (file && file.size > E.BYTES) throw Error("limit");
       let input = gitText.value;
       if (!file && exceedsGitLimit(input)) {
         throw Error("limit");
       }
       if (file) {
         const bytes = await file.arrayBuffer().catch(() => {
           throw Error("unreadable");
         });
         input = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
       }
       const changes = file && !input.trim() ? [] : E.parse(input);
       const importedExample = input.trimStart().startsWith("{") && JSON.parse(input).example === true;
       render(changes, "git", importedExample);
     }
   } catch (error) {
     if (mode !== "git" && error?.name === "AbortError") {
       if (mode === "single") {
         singleFile.value = "";
         pickerFeedback.get(singleFile)();
       }
       message.textContent = FileReport.aborted;
       message.focus({ preventScroll: true });
       return;
     }
     const readErrors = {
       single: FileReport.readError,
       files: comparing ? VersionReport.t.readError : b[5],
       folder: copy.folderError,
       git: copy.gitError,
     };
     const limits = { git: copy.gitLimit };
     const help =
       error?.message === "limit"
         ? limits[mode] || a[19]
         : error?.message === "unreadable" && !comparing
           ? FileReport.readError
           : readErrors[mode];
     showError(help);
   } finally {
     inspection = null;
     comparing = false;
     lock(false);
   }

   if (result) {
     if (example) FileReport.syncExample(example);
     showResult();
   }
 }

 run.addEventListener("click", () => runReview());
 $("new-file").addEventListener("click", chooseSingleFile);

 function openExample(kind) {
   if (busy) return;
   if (kind === "compare" || kind === "fields") {
     if (kind === "compare") versionInputs.useFiles();
     setMode("files");
     runReview(kind);
     return;
   }
   if (kind !== "git") {
     setMode("single");
     runReview(kind);
     return;
   }
   setMode("git");
   setGitSource("text");
   const example = " M src/checkout.ts\n D tests/checkout.test.ts\n M package.json\n?? docs/notes.md\n";
   render(E.parse(example), "git", true);
   FileReport.syncExample(kind);
   showResult();
 }

 clear.addEventListener("click", () => {
   if (busy) {
     inspection?.abort();
     return;
   }
   for (const input of pickers) {
     input.value = "";
     pickerFeedback.get(input)();
   }
   gitText.value = "";
   versionInputs.clear();
   inputChanged();
   if (mode === "files") focusComparison();
   if (mode === "single") {
     singleFile.focus({ preventScroll: true });
     $("review").scrollIntoView({ block: "start", behavior: "instant" });
   }
 });
 $("save-report").addEventListener("click", () => {
   if (result)
     downloadReport(JSON.stringify(result, null, 2) + "\n", "application/json", "verify-review.json");
 });
 readableDownload?.addEventListener("click", () => {
   if (result)
     downloadReport(
       "\uFEFF" + reportAsText(),
       "text/plain;charset=utf-8",
       lang === "tr" ? "verify-rapor.txt" : "verify-review.txt",
     );
 });
 setMode("single");
 controls.hidden = false;
 FileReport.setupExamples(openExample);
})();
