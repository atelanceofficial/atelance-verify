"use strict";

// Single-file reports use the same localized facts in the UI and TXT export.
// Only numbers, categories and diagnostics leave the parsers.
const FileReport = (() => {
  const labels = {
    tr: {
      largePdf: "Bu PDF’nin boyutu 64 MiB sınırını aşıyor. SHA-256 değeri hesaplandı, satırlar sayılmadı.",
      largeText: "64 MiB üzerindeki metinlerde satırlar sayılır. JSON ve çakışma kontrolü yapılmaz.",
      examples: {
        choose: "Örnek seç",
        close: "Kapat",
        title: "Örnek rapor",
        pdf: "PDF satır sayısı",
        json: "Geçerli JSON",
        error: "JSON hatasını bul",
        git: "Git değişiklikleri",
      },
      cancel: "İptal et",
      aborted: "İnceleme iptal edildi.",
      readable: "Metin içeren sayfalar",
      hints: {
        trailing_comma: "Kapanıştan hemen önceki virgülü kaldır.",
        object_key: "Nesne anahtarlarını çift tırnak içine al.",
        colon: "Anahtar ile değer arasına iki nokta ekle.",
        separator: "Öğeler arasındaki virgülü ve kapanış parantezini kontrol et.",
        string: "Metnin kapanış tırnağını ve kaçış karakterlerini kontrol et.",
        trailing_content: "Dosyada tek bir JSON değeri olmalı. Birden çok kaydı bir dizi içine alabilirsin.",
        value: "Bu konumda geçerli bir JSON değeri bekleniyor.",
      },
      prompt: "İncelemek için bir dosya seç.",
      title: "Dosya raporu",
      name: "Dosya adı",
      byteSize: "Boyut (bayt)",
      format: "Dosya türü",
      digest: "Dosya parmak izi (SHA-256)",
      lines: "Satır sayısı",
      json: "JSON biçimi",
      valid: "Geçerli",
      invalid: "Geçersiz",
      unknown: "İkili dosya",
      readError: "Dosya okunamadı. Dosyayı yeniden seçip dene.",
      notice: "Bu rapor dosyanın güvenli olduğunu garanti etmez.",
      findings: {
        empty: ["Dosya boş", "Dosyanın boş olması gerekip gerekmediğine bak."],
        signature: [
          "Dosya uzantısı içeriğiyle eşleşmiyor",
          "Dosyanın doğru biçimde kaydedildiğini kontrol et.",
        ],
        json: ["JSON biçimi geçersiz", "Dosyadaki JSON yazımını kontrol et."],
        conflict: ["Olası birleştirme çakışması", "Çakışan satırları incele ve gerekirse çakışmayı çöz."],
        sensitive: [
          "Dosya gizli bilgi içerebilir",
          "Özel anahtar ve giriş bilgisi içeren dosyaları kendi cihazında tut.",
        ],
      },
      notJson: "JSON değil",
      binary: "Uygulanmaz",
      no_text: "Metin yok",
      locked: "Şifreli",
      limit: "Sınır aşıldı",
      unreadable: "Okunamadı",
      unavailable: "Erişilemiyor",
      depth: "İç içe yapı sınırı",
      types: ["Nesne", "Dizi", "Metin", "Sayı", "Mantıksal", "null"],
      position: (l, c) => `Satır ${l}, sütun ${c}`,
      page: "Sayfa",
      pages: "Sayfa sayısı",
      distribution: "Sayfa başına satır",
      bytes: "bayt",
      pdf: "Satır sayısı yaklaşıktır. Görsellerdeki yazılar hesaba katılmaz.",
      scan: "Bu PDF’de okunabilir metin katmanı bulunamadı. Görsellerdeki yazılar için OCR gerekir.",
      password: "Metin satırlarını saymak için PDF’nin şifresiz bir kopyasını seç.",
      capped: "PDF inceleme sınırına ulaşıldı. Kısmi bir toplam gösterilmedi.",
      failed: "PDF’nin metin katmanı okunamadı. Dosyanın sağlam bir kopyasını dene.",
      missing: "PDF okuyucu başlatılamadı. Sayfayı yenileyip yeniden dene.",
      newFile: "Yeni dosya",
      print: "Yazdır",
      printHint: "Yazdır veya PDF olarak kaydet",
      copy: "Kopyala",
      paste: "Karşılaştırmak için özeti yapıştır",
      size: "Boyut",
    },
    en: {
      largePdf: "This PDF exceeds 64 MiB. Its SHA-256 is ready. Line counting was skipped.",
      largeText:
        "This file exceeds 64 MiB. Lines were counted. JSON and conflict checks are limited to smaller files.",
      examples: {
        choose: "Choose an example",
        close: "Close",
        title: "Example report",
        pdf: "PDF line count",
        json: "Valid JSON",
        error: "Find a JSON error",
        git: "Git changes",
      },
      cancel: "Cancel",
      aborted: "Inspection canceled.",
      readable: "Pages with text",
      hints: {
        trailing_comma: "Remove the comma before the closing bracket or brace.",
        object_key: "Enclose object keys in double quotes.",
        colon: "Insert a colon between the key and its value.",
        separator: "Check the comma between entries or the closing bracket or brace.",
        string: "Check for a missing closing quote or an invalid escape sequence.",
        trailing_content: "Use a single JSON value. To store multiple records, put them in an array.",
        value: "A valid JSON value is expected here.",
      },
      prompt: "Select file",
      title: "File analysis",
      name: "File name",
      byteSize: "Size (bytes)",
      format: "Detected format",
      digest: "SHA-256 fingerprint",
      lines: "Lines",
      json: "JSON syntax",
      valid: "Valid",
      invalid: "Invalid",
      unknown: "Unknown / binary",
      readError: "Choose one file and try again.",
      notice: "This report cannot guarantee that the file is safe.",
      findings: {
        empty: ["Empty file", "Check whether the file should contain data."],
        signature: [
          "File header does not match extension",
          "Check the file format; this is not proof of corruption.",
        ],
        json: ["Invalid JSON syntax", "Check the JSON structure."],
        conflict: ["Possible merge conflict markers", "Review the text for unresolved merge conflicts."],
        sensitive: ["Potentially sensitive file name", "Avoid sharing private keys or credentials."],
      },
      notJson: "Not JSON",
      binary: "Not applicable",
      no_text: "No text",
      locked: "Encrypted",
      limit: "Limit reached",
      unreadable: "Unreadable",
      unavailable: "Unavailable",
      depth: "Nesting limit",
      types: ["Object", "Array", "String", "Number", "Boolean", "null"],
      position: (l, c) => `Line ${l}, column ${c}`,
      page: "Page",
      pages: "Pages",
      distribution: "Lines per page",
      bytes: "bytes",
      pdf: "Text on the same baseline counts as one line. Text in images is excluded.",
      scan: "No readable text layer was found. Text in images requires OCR.",
      password: "Choose an unencrypted PDF to count text lines.",
      capped: "The PDF reached the inspection limit. No partial total is shown.",
      failed: "The PDF text layer could not be read. Try another copy of the document.",
      missing: "The PDF reader could not start. Reload the page and try again.",
      newFile: "New file",
      print: "Print",
      printHint: "Print or save as PDF",
      copy: "Copy",
      paste: "Paste a hash to compare",
      size: "Size",
    },
    de: {
      largePdf:
        "Diese PDF-Datei ist größer als 64 MiB. Der SHA-256-Wert liegt vor. Die Zeilenzahl wurde nicht ermittelt.",
      largeText:
        "Über 64 MiB werden die Zeilen gezählt. Die Prüfung auf JSON und Konfliktmarkierungen entfällt.",
      examples: {
        choose: "Beispiel auswählen",
        close: "Schließen",
        title: "Beispielbericht",
        pdf: "PDF-Zeilenzahl",
        json: "Gültiges JSON",
        error: "JSON-Fehler finden",
        git: "Git-Änderungen",
      },
      cancel: "Abbrechen",
      aborted: "Prüfung abgebrochen.",
      readable: "Seiten mit Text",
      hints: {
        trailing_comma: "Entferne das Komma vor der schließenden Klammer.",
        object_key: "Setze Objektschlüssel in doppelte Anführungszeichen.",
        colon: "Füge zwischen Schlüssel und Wert einen Doppelpunkt ein.",
        separator: "Prüfe das Komma zwischen den Einträgen oder die schließende Klammer.",
        string: "Prüfe das schließende Anführungszeichen und die Escape-Sequenzen.",
        trailing_content: "Verwende einen einzigen JSON-Wert. Mehrere Datensätze können in einem Array stehen.",
        value: "Hier wird ein gültiger JSON-Wert erwartet.",
      },
      prompt: "Datei auswählen",
      title: "Dateianalyse",
      name: "Dateiname",
      byteSize: "Größe (Bytes)",
      format: "Erkanntes Format",
      digest: "SHA-256-Fingerabdruck",
      lines: "Zeilen",
      json: "JSON-Syntax",
      valid: "Gültig",
      invalid: "Ungültig",
      unknown: "Unbekannt / binär",
      readError: "Wählen Sie eine Datei und versuchen Sie es erneut.",
      notice: "Dieser Bericht garantiert nicht, dass die Datei sicher ist.",
      findings: {
        empty: ["Leere Datei", "Prüfen Sie, ob die Datei Daten enthalten sollte."],
        signature: ["Dateikopf passt nicht zur Endung", "Prüfen Sie das Format; dies beweist keinen Defekt."],
        json: ["Ungültige JSON-Syntax", "Prüfen Sie die JSON-Struktur."],
        conflict: [
          "Mögliche Konfliktmarkierungen",
          "Prüfen Sie den Text auf ungelöste Zusammenführungskonflikte.",
        ],
        sensitive: ["Potenziell sensibler Dateiname", "Teilen Sie keine privaten Schlüssel oder Zugangsdaten."],
      },
      notJson: "Kein JSON",
      binary: "Entfällt",
      no_text: "Kein Text",
      locked: "Verschlüsselt",
      limit: "Limit erreicht",
      unreadable: "Unlesbar",
      unavailable: "Nicht verfügbar",
      depth: "Zu tief verschachtelt",
      types: ["Objekt", "Array", "Zeichenkette", "Zahl", "Boolesch", "null"],
      position: (l, c) => `Zeile ${l}, Spalte ${c}`,
      page: "Seite",
      pages: "Seiten",
      distribution: "Zeilen pro Seite",
      bytes: "Bytes",
      pdf: "Text auf derselben Grundlinie zählt als eine Zeile. Text in Bildern ist ausgeschlossen.",
      scan: "Keine lesbare Textebene gefunden. Text in Bildern erfordert OCR.",
      password: "Zum Zählen der Zeilen ein unverschlüsseltes PDF wählen.",
      capped: "Das PDF-Limit wurde erreicht. Es wird keine Teilsumme angezeigt.",
      failed: "PDF-Text nicht lesbar. Versuchen Sie eine andere Kopie.",
      missing: "Der PDF-Reader konnte nicht starten. Laden Sie die Seite neu.",
      newFile: "Neue Datei",
      print: "Drucken",
      printHint: "Drucken oder als PDF speichern",
      copy: "Kopieren",
      paste: "Hash zum Vergleich einfügen",
      size: "Größe",
    },
    fr: {
      largePdf: "Ce PDF dépasse 64 Mio. Son empreinte SHA-256 est disponible. Les lignes ne sont pas comptées.",
      largeText:
        "Le fichier dépasse 64 Mio. Les lignes sont comptées. Les contrôles JSON et des conflits sont désactivés à cette taille.",
      examples: {
        choose: "Choisir un exemple",
        close: "Fermer",
        title: "Rapport exemple",
        pdf: "Lignes du PDF",
        json: "JSON valide",
        error: "Repérer une erreur JSON",
        git: "Modifications Git",
      },
      cancel: "Annuler",
      aborted: "Analyse annulée.",
      readable: "Pages avec texte",
      hints: {
        trailing_comma: "Supprimez la virgule avant le crochet ou l’accolade de fermeture.",
        object_key: "Placez les clés de l’objet entre guillemets doubles.",
        colon: "Ajoutez deux-points entre la clé et sa valeur.",
        separator: "Vérifiez la virgule entre les éléments, le crochet ou l’accolade de fermeture.",
        string: "Vérifiez le guillemet de fermeture et les séquences d’échappement.",
        trailing_content: "Utilisez une seule valeur JSON. Pour plusieurs enregistrements, créez un tableau.",
        value: "Une valeur JSON valide est attendue ici.",
      },
      prompt: "Choisir un fichier",
      title: "Analyse du fichier",
      name: "Nom du fichier",
      byteSize: "Taille (octets)",
      format: "Format détecté",
      digest: "Empreinte SHA-256",
      lines: "Lignes",
      json: "Syntaxe JSON",
      valid: "Valide",
      invalid: "Invalide",
      unknown: "Inconnu / binaire",
      readError: "Choisissez un fichier et réessayez.",
      notice: "Ce rapport ne garantit pas que le fichier est sûr.",
      findings: {
        empty: ["Fichier vide", "Vérifiez si le fichier doit contenir des données."],
        signature: [
          "En-tête incompatible avec l’extension",
          "Vérifiez le format ; cela ne prouve pas une corruption.",
        ],
        json: ["Syntaxe JSON invalide", "Vérifiez la structure JSON."],
        conflict: ["Marqueurs de conflit possibles", "Recherchez les conflits de fusion non résolus."],
        sensitive: [
          "Nom de fichier potentiellement sensible",
          "Ne partagez pas de clés privées ni d’identifiants.",
        ],
      },
      notJson: "Hors JSON",
      binary: "Sans objet",
      no_text: "Aucun texte",
      locked: "Chiffré",
      limit: "Limite atteinte",
      unreadable: "Illisible",
      unavailable: "Indisponible",
      depth: "Imbrication excessive",
      types: ["Objet", "Tableau", "Chaîne", "Nombre", "Booléen", "null"],
      position: (l, c) => `Ligne ${l}, colonne ${c}`,
      page: "Page",
      pages: "Pages",
      distribution: "Lignes par page",
      bytes: "octets",
      pdf: "Le texte aligné sur une même ligne de base compte pour une ligne. Les images sont exclues.",
      scan: "Aucune couche de texte lisible. Le texte des images nécessite une reconnaissance optique.",
      password: "Choisissez un PDF non chiffré pour compter les lignes.",
      capped: "Limite du PDF atteinte. Aucun total partiel affiché.",
      failed: "Impossible de lire le texte du PDF. Essayez une autre copie.",
      missing: "Le lecteur PDF ne démarre pas. Rechargez la page.",
      newFile: "Autre fichier",
      print: "Imprimer",
      printHint: "Imprimer ou enregistrer en PDF",
      copy: "Copier",
      paste: "Collez une empreinte à comparer",
      size: "Taille",
    },
    es: {
      largePdf: "Este PDF supera los 64 MiB. Se calculó la huella SHA-256 y se omitió el recuento de líneas.",
      largeText:
        "Este archivo supera los 64 MiB. Se contaron las líneas y se omitieron las comprobaciones de JSON y de conflictos.",
      examples: {
        choose: "Elige un ejemplo",
        close: "Cerrar",
        title: "Informe de ejemplo",
        pdf: "Líneas del PDF",
        json: "JSON válido",
        error: "Detectar un error JSON",
        git: "Cambios en Git",
      },
      cancel: "Cancelar",
      aborted: "Análisis cancelado.",
      readable: "Páginas con texto",
      hints: {
        trailing_comma: "Elimina la coma antes de la llave o el corchete de cierre.",
        object_key: "Pon las claves del objeto entre comillas dobles.",
        colon: "Añade dos puntos entre la clave y el valor.",
        separator: "Revisa la coma entre los elementos y el corchete o llave de cierre.",
        string: "Revisa las comillas de cierre y las secuencias de escape.",
        trailing_content: "Usa un único valor JSON. Puedes agrupar varios registros en una matriz.",
        value: "Aquí se espera un valor JSON válido.",
      },
      prompt: "Elegir archivo",
      title: "Análisis del archivo",
      name: "Nombre del archivo",
      byteSize: "Tamaño (bytes)",
      format: "Formato detectado",
      digest: "Huella SHA-256",
      lines: "Líneas",
      json: "Sintaxis JSON",
      valid: "Válida",
      invalid: "No válida",
      unknown: "Desconocido / binario",
      readError: "Elija un archivo e inténtelo de nuevo.",
      notice: "Este informe no garantiza que el archivo sea seguro.",
      findings: {
        empty: ["Archivo vacío", "Compruebe si el archivo debería contener datos."],
        signature: [
          "La cabecera no coincide con la extensión",
          "Compruebe el formato; esto no demuestra corrupción.",
        ],
        json: ["Sintaxis JSON no válida", "Revise la estructura JSON."],
        conflict: [
          "Posibles marcadores de conflicto",
          "Revise el texto en busca de conflictos de fusión pendientes.",
        ],
        sensitive: [
          "Nombre de archivo potencialmente sensible",
          "No comparta claves privadas ni credenciales.",
        ],
      },
      notJson: "No es JSON",
      binary: "No aplica",
      no_text: "Sin texto",
      locked: "Cifrado",
      limit: "Límite alcanzado",
      unreadable: "Ilegible",
      unavailable: "No disponible",
      depth: "Límite de anidación",
      types: ["Objeto", "Matriz", "Cadena", "Número", "Booleano", "null"],
      position: (l, c) => `Línea ${l}, columna ${c}`,
      page: "Página",
      pages: "Páginas",
      distribution: "Líneas por página",
      bytes: "bytes",
      pdf: "El texto sobre una misma línea base cuenta como una línea. Se excluyen las imágenes.",
      scan: "Sin capa de texto legible. El texto de imágenes requiere OCR.",
      password: "Elige un PDF sin cifrar para contar las líneas.",
      capped: "Se alcanzó el límite del PDF. No se muestra un total parcial.",
      failed: "No se pudo leer el texto del PDF. Prueba con otra copia.",
      missing: "No se pudo iniciar el lector de PDF. Recarga la página.",
      newFile: "Otro archivo",
      print: "Imprimir",
      printHint: "Imprimir o guardar como PDF",
      copy: "Copiar",
      paste: "Pega una huella para comparar",
      size: "Tamaño",
    },
    zh: {
      largePdf: "此 PDF 超过 64 MiB，已计算 SHA-256，未统计行数。",
      largeText: "此文件超过 64 MiB，已统计行数，未检查 JSON 语法或冲突标记。",
      examples: {
        choose: "选择示例",
        close: "关闭",
        title: "示例报告",
        pdf: "PDF 行数",
        json: "有效 JSON",
        error: "查找 JSON 错误",
        git: "Git 更改",
      },
      cancel: "取消",
      aborted: "已取消检查。",
      readable: "含文本的页数",
      hints: {
        trailing_comma: "删除右括号前的逗号。",
        object_key: "请用双引号括起对象的键。",
        colon: "请在键和值之间添加冒号。",
        separator: "请检查各项间的逗号及右括号。",
        string: "请检查结束引号和转义序列。",
        trailing_content: "只允许一个 JSON 值。可将多条记录放入一个数组。",
        value: "此处应为有效的 JSON 值。",
      },
      prompt: "选择文件",
      title: "文件分析",
      name: "文件名",
      byteSize: "大小（字节）",
      format: "检测到的格式",
      digest: "SHA-256 指纹",
      lines: "行数",
      json: "JSON 语法",
      valid: "有效",
      invalid: "无效",
      unknown: "未知 / 二进制",
      readError: "请选择一个文件后重试。",
      notice: "此报告无法保证文件安全。",
      findings: {
        empty: ["空文件", "检查文件是否应包含数据。"],
        signature: ["文件头与扩展名不符", "请检查文件格式；这并不能证明文件损坏。"],
        json: ["JSON 语法无效", "检查 JSON 结构。"],
        conflict: ["可能存在合并冲突标记", "检查文本是否存在未解决的合并冲突。"],
        sensitive: ["文件名可能涉及敏感信息", "请勿分享私钥或凭据。"],
      },
      notJson: "非 JSON",
      binary: "不适用",
      no_text: "无文本",
      locked: "已加密",
      limit: "达到上限",
      unreadable: "无法读取",
      unavailable: "不可用",
      depth: "达到嵌套上限",
      types: ["对象", "数组", "字符串", "数字", "布尔值", "null"],
      position: (l, c) => `第 ${l} 行，第 ${c} 列`,
      page: "页",
      pages: "页数",
      distribution: "每页行数",
      bytes: "字节",
      pdf: "同一基线的文本算作一行，不包括图像中的文字。",
      scan: "未找到可读的文本层。图像中的文字需使用 OCR 识别。",
      password: "请选择未加密的 PDF 以统计行数。",
      capped: "已达到 PDF 检查上限，不显示部分总数。",
      failed: "无法读取 PDF 文本。请尝试其他副本。",
      missing: "无法启动 PDF 阅读器。请刷新页面。",
      newFile: "新文件",
      print: "打印",
      printHint: "打印或另存为 PDF",
      copy: "复制",
      paste: "粘贴哈希值进行比较",
      size: "大小",
    },
    ar: {
      largePdf: "يتجاوز ملف PDF هذا 64 MiB. حُسبت بصمة SHA-256 دون عدّ الأسطر.",
      largeText: "يتجاوز الملف 64 MiB. عُدّت الأسطر دون التحقق من JSON أو علامات التعارض.",
      examples: {
        choose: "اختر مثالاً",
        close: "إغلاق",
        title: "تقرير تجريبي",
        pdf: "عدد أسطر PDF",
        json: "ملف JSON صالح",
        error: "العثور على خطأ JSON",
        git: "تغييرات Git",
      },
      cancel: "إلغاء",
      aborted: "تم إلغاء الفحص.",
      readable: "الصفحات التي تحتوي على نص",
      hints: {
        trailing_comma: "احذف الفاصلة قبل قوس الإغلاق.",
        object_key: "ضع مفاتيح الكائن بين علامتي اقتباس مزدوجتين.",
        colon: "أضف نقطتين رأسيتين بين المفتاح وقيمته.",
        separator: "تحقق من الفاصلة بين العناصر وقوس الإغلاق.",
        string: "تحقق من علامة الاقتباس الختامية وتسلسلات الإفلات.",
        trailing_content: "استخدم قيمة JSON واحدة. يمكنك وضع عدة سجلات في مصفوفة.",
        value: "يجب إدخال قيمة JSON صالحة هنا.",
      },
      prompt: "اختر ملفاً",
      title: "تحليل الملف",
      name: "اسم الملف",
      byteSize: "الحجم (بايت)",
      format: "الصيغة المكتشفة",
      digest: "بصمة SHA-256",
      lines: "الأسطر",
      json: "صياغة JSON",
      valid: "صحيحة",
      invalid: "غير صحيحة",
      unknown: "غير معروف / ثنائي",
      readError: "اختر ملفاً واحداً وحاول مجدداً.",
      notice: "لا يضمن هذا التقرير أن الملف آمن.",
      findings: {
        empty: ["ملف فارغ", "تحقق مما إذا كان ينبغي أن يحتوي الملف على بيانات."],
        signature: ["ترويسة الملف لا تطابق الامتداد", "تحقق من الصيغة؛ لا يثبت هذا تلف الملف."],
        json: ["صياغة JSON غير صحيحة", "راجع بنية JSON."],
        conflict: ["علامات تعارض دمج محتملة", "راجع النص بحثاً عن تعارضات دمج لم تُحل."],
        sensitive: ["اسم ملف قد يكون حساساً", "لا تشارك المفاتيح الخاصة أو بيانات الاعتماد."],
      },
      notJson: "ليس JSON",
      binary: "لا ينطبق",
      no_text: "لا يوجد نص",
      locked: "مشفّر",
      limit: "تجاوز الحد",
      unreadable: "تعذرت القراءة",
      unavailable: "غير متاح",
      depth: "حد التداخل",
      types: ["كائن", "مصفوفة", "نص", "رقم", "منطقي", "null"],
      position: (l, c) => `السطر ${l}، العمود ${c}`,
      page: "صفحة",
      pages: "الصفحات",
      distribution: "الأسطر في كل صفحة",
      bytes: "بايت",
      pdf: "يُحسب النص على خط أساس واحد كسطر واحد. تُستبعد الكتابة في الصور.",
      scan: "لا توجد طبقة نص مقروءة. تتطلب قراءة النص في الصور التعرف الضوئي على الحروف.",
      password: "اختر ملف PDF غير مشفّر لعد الأسطر.",
      capped: "تم بلوغ حد فحص PDF. لن يُعرض مجموع جزئي.",
      failed: "تعذرت قراءة نص PDF. جرّب نسخة أخرى.",
      missing: "تعذر تشغيل قارئ PDF. أعد تحميل الصفحة.",
      newFile: "ملف جديد",
      print: "طباعة",
      printHint: "طباعة أو حفظ بصيغة PDF",
      copy: "نسخ",
      paste: "ألصق البصمة للمقارنة",
      size: "الحجم",
    },
  };

  const lang = document.documentElement.lang.split("-")[0];
  const t = labels[lang] || labels.en;
  const number = new Intl.NumberFormat(lang);
  const fmt = (n) => number.format(n);
  const $ = (id) => document.getElementById(id);
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  const paths = {
    compare: "M3 7h17l-4-4m5 14H4l4 4",
    link: "M9 15l6-6M10 6l1-1a5.7 5.7 0 0 1 8 8l-2 2M14 18l-1 1a5.7 5.7 0 0 1-8-8l2-2",
    search: "M19 19l-4-4m2-5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z",
    copy: "M9 9h12v12H9zM5 15H3V3h12v2",
    close: "M6 6l12 12M6 18 18 6",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    git: "M6 4v11m3 3a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM21 6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM18 9q0 9-9 9",
    error: "M12 3 2 21h20L12 3Zm0 6v5m0 3v.2",
    lines: "M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h9",
    json: "M9 3H8a3 3 0 0 0-3 3v3q0 3-3 3 3 0 3 3v3a3 3 0 0 0 3 3h1m6 0h1a3 3 0 0 0 3-3v-3q0-3 3-3-3 0-3-3V6a3 3 0 0 0-3-3h-1",
    pages: "M5 2h10l4 4v16H5ZM14 2v5h5M9 11h6m-6 4h4",
    size: "M3 6h18v12H3zM7 6v5m5-5v3m5-3v5",
    down: "m6 9 6 6 6-6",
    plus: "M5 12h14M12 5v14",
    download: "M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
    printer: "M6 8V3h12v5M5 17H3V8h18v9h-2M6 13h12v8H6zM17 11h1",
    fingerprint:
      "M3 10a9 9 0 0 1 18 2m-2 5q1-3 0-6M6 16q-2-10 6-10 5 0 5 6 0 5-2 8M9 20q-1-3-1-8a4 4 0 0 1 8 0m-4 0q0 7-1 10",
  };
  function svg(tag, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
  }
  function icon(key) {
    const node = svg("svg", { viewBox: "0 0 24 24", "aria-hidden": "true", class: "glyph-" + key });
    node.append(svg("path", { d: paths[key] }));
    return node;
  }

  // The contours are a visual signature derived from this file's SHA-256.
  // They are decorative. Exact comparison always uses the full digest.
  function contours(hash) {
    const graphic = svg("svg", { viewBox: "0 0 340 138", "aria-hidden": "true", class: "contour" });
    const values = hash.match(/../g).map((v) => parseInt(v, 16) / 255);
    // Collapse the digest into five phase shifts once, outside the drawing loop.
    const phase = Array(5).fill(0);
    values.forEach((v, i) => {
      phase[i % 5] += v * 2 * Math.PI;
    });
    for (let n = 0; n < 25; n++) {
      const points = [];
      for (let i = 0; i <= 100; i++) {
        const x = i / 100;
        const a = x * 2 * Math.PI;
        const r =
          14 +
          n * 3.9 +
          Math.sin(a * 3 + phase[0] + n * 0.058) * 8 +
          Math.sin(a * 5 + phase[1] + n * 0.08) * 4 +
          Math.sin(a * 4 + phase[2]) * 3 +
          Math.cos(a * 2 + phase[3] - n * 0.03) * 6 +
          Math.cos(a + phase[4]) * 3;
        const px = 178 + Math.cos(a) * r * 1.54 + Math.sin(a) * r * 0.28;
        const py = 67 + Math.sin(a) * r * 0.83 - Math.cos(a) * r * 0.24;
        points.push((i ? "L" : "M") + px.toFixed(1) + " " + py.toFixed(1));
      }
      graphic.append(svg("path", { d: points.join("") + "Z" }));
    }
    return graphic;
  }

  const typeKeys = ["object", "array", "string", "number", "boolean", "null"];
  function describe(file) {
    const isPdf = file.format === "PDF";
    const status = file.pdf_status;
    const type = t.types[typeKeys.indexOf(file.json_type)];
    const error = file.json_error;
    const coverage =
      status === "ok" && file.pages_with_text < file.pages
        ? t.readable + " · " + fmt(file.pages_with_text) + " / " + fmt(file.pages)
        : "";
    return {
      coverage,
      format: file.format === "unknown" ? t.unknown : file.format,
      lines: file.lines === null ? t[status] || t.binary : (isPdf ? "≈ " : "") + fmt(file.lines),
      json:
        file.json === "valid"
          ? t.valid
          : file.json === "invalid"
            ? t.invalid
            : file.json === "depth_limit"
              ? t.depth
              : file.json === "size_limit"
                ? t.limit
                : t.notJson,
      detail: type || (error ? t.position(fmt(error.line), fmt(error.column)) : ""),
      note:
        file.json === "size_limit"
          ? t.largeText
          : {
              no_text: t.scan,
              locked: t.password,
              limit: file.streamed ? t.largePdf : t.capped,
              unreadable: t.failed,
              unavailable: t.missing,
              ok: [t.pdf, coverage].filter(Boolean).join(" "),
            }[status],
    };
  }
  function facts(file) {
    const info = describe(file);
    return [
      [t.name, VerifyEngine.visible(file.name)],
      [t.byteSize, fmt(file.size)],
      [t.format, info.format],
      ...(file.pages ? [[t.pages, fmt(file.pages)]] : []),
      [t.lines, info.lines],
      [t.json, [info.json, info.detail, file.json === "size_limit" && info.note].filter(Boolean).join(" · ")],
      ...(file.format === "PDF" && info.note ? [["PDF", info.note]] : []),
      ...(file.page_lines?.length && file.lines ? [[t.distribution, file.page_lines.map(fmt).join(", ")]] : []),
      [t.digest, file.sha256],
    ];
  }
  function metric(label, key, value, extra) {
    const node = el("div", "measure measure-" + key);
    const term = el("dt");
    term.append(icon(key), label);
    const field = el("dd", "", value);
    if (typeof value === "string" && value.length > 8) field.classList.add("compact");
    node.append(term, field);
    if (extra) field.append(el("small", "", extra));
    return node;
  }
  // A compact preview of the actual page counts. For long documents the
  // preview samples evenly spaced pages. The expanded list retains every page.
  function pagePreview(data, max) {
    const n = Math.min(data.length, 28);
    const graph = svg("svg", {
      viewBox: "0 0 " + n * 5 + " 24",
      width: n * 5,
      height: 24,
      "aria-hidden": "true",
      class: "page-preview",
    });
    for (let i = 0; i < n; i++) {
      const page = n === 1 ? 0 : Math.round((i * (data.length - 1)) / (n - 1));
      const height = Math.max(1, Math.round((data[page] * 23) / max));
      graph.append(svg("rect", { x: 5 * i, y: 24 - height, width: 3, height, rx: 1 }));
    }
    return graph;
  }
  // The printed overview contains a bar for every page. Keep it on one
  // sheet even for a long PDF and space the numeric labels far enough apart.
  function printedDistribution(data) {
    const figure = el("figure", "print-chart");
    const graph = svg("svg", { viewBox: "0 0 654 111", "aria-hidden": "true" });
    // Reserve a half-label on either edge. Rounding eight equally spaced
    // indices could otherwise put localized labels on adjacent narrow bars.
    const inset = 44;
    const step = (654 - inset * 2) / data.length;
    const peak = Math.max(1, ...data);
    const stride = data.length <= 8 ? 1 : Math.ceil(78 / step);
    const labels = 1 + Math.floor((data.length - 1) / stride);
    const center = (i) => inset + ((document.dir === "rtl" ? data.length - 1 - i : i) + 0.5) * step;
    const top = (i) => 85 - (data[i] * 63) / peak;
    const bars = data.map((_, i) => `M${center(i).toFixed(2)} 85V${top(i).toFixed(2)}`).join("");
    graph.append(
      svg("path", {
        d: bars,
        stroke: "#187654",
        "stroke-width": Math.min(37, step * 0.76),
        "stroke-linecap": "butt",
      }),
    );
    graph.append(svg("path", { d: "M1 85.5H653", stroke: "#adc9b7", "stroke-width": 1 }));
    for (let n = 0; n < labels; n++) {
      const i = labels === 1 ? 0 : Math.round((n * (data.length - 1)) / (labels - 1));
      const label = svg("text", { x: center(i), y: 104 });
      label.textContent = t.page + " " + fmt(i + 1);
      const value = svg("text", { x: center(i), y: top(i) - 6 });
      value.textContent = fmt(data[i]);
      graph.append(label, value);
    }
    figure.append(el("figcaption", "", t.distribution), graph);
    return figure;
  }
  function distribution(data, note) {
    const panel = el("details", "distribution");
    const summary = el("summary");
    const max = Math.max(...data);
    summary.append(t.distribution, pagePreview(data, max), icon("down"));
    const list = el("ol");
    list.tabIndex = 0;
    list.setAttribute("aria-label", t.distribution);
    panel.append(summary, el("p", "fine", note), list);
    panel.addEventListener("toggle", () => {
      if (!panel.open || list.childElementCount) return;
      data.forEach((value, i) => {
        const row = el("li");
        const bar = el("span", "bar");
        const fill = el("i");
        fill.style.width = (100 * value) / max + "%";
        bar.append(fill);
        row.append(el("span", "", t.page + " " + fmt(i + 1)), bar, el("bdi", "", fmt(value)));
        list.append(row);
      });
    });
    return panel;
  }
  function render(file, findings, formatSize, example) {
    const box = $("single-details");
    const info = describe(file);
    const identity = el("div", "identity");
    const paper = el("span", "file-symbol");
    paper.setAttribute("aria-hidden", "true");
    const shortName = { SQLite: "DB", BZIP2: "BZ2", WOFF2: "WOFF", "ISO BMFF": "BMFF", unknown: "BIN" };
    const badge =
      file.format === "PDF"
        ? "PDF"
        : ["valid", "invalid", "depth_limit"].includes(file.json)
          ? "{ }"
          : file.text_checked
            ? "TXT"
            : shortName[file.format] || file.format;
    paper.dataset.kind = file.format === "PDF" ? "pdf" : "other";
    paper.append(el("bdi", "", badge.length <= 4 ? badge : "BIN"));
    const meta = el("div", "file-meta");
    const title = el("h4", "file-name");
    title.append(el("bdi", "", VerifyEngine.visible(file.name)));
    const sub = el("p");
    sub.append(
      el("bdi", "", info.format),
      el("span", "sep", "·"),
      el("bdi", "", fmt(file.size) + " " + t.bytes),
    );
    meta.append(title, sub);
    identity.append(contours(file.sha256), paper, meta);

    const stats = el("dl", "measurements");
    stats.dataset.json = file.json;
    stats.append(
      metric(t.lines, "lines", info.lines),
      metric(t.json, "json", info.json, info.detail),
      metric(t.size, "size", formatSize(file.size)),
    );
    if (file.pages) stats.append(metric(t.pages, "pages", fmt(file.pages)));
    box.replaceChildren(identity, stats);
    if (file.pdf_status === "ok") {
      box.append(
        distribution(file.page_lines, info.note),
        printedDistribution(file.page_lines),
        el("p", "print-note", info.note),
      );
    } else if (info.note) box.append(el("p", "pdf-note", info.note));
    for (const finding of findings) {
      const card = el("article", "review-finding");
      card.append(el("h4", "", finding.title), el("p", "", finding.next_step));
      box.append(card);
    }

    $("fingerprint").textContent = file.sha256;
    $("result-title").textContent = example ? t.examples.title : t.title;
  }
  function finding(id, file) {
    const [title, next_step] = t.findings[id];
    const hint = id === "json" && file.json_error ? t.hints[file.json_error.code] : null;
    return { id, title, next_step: hint || next_step };
  }
  const examples = ["compare", "fields", "pdf", "json", "error", "git"];
  // Only built-in examples may be carried across locales. An inspection of
  // the visitor’s own files clears any previous example from the address.
  function syncExample(kind) {
    const example = examples.includes(kind) ? kind : null;
    function update(href) {
      const url = new URL(href);
      if (example) url.searchParams.set("example", example);
      else url.searchParams.delete("example");
      return url.href;
    }
    for (const link of document.querySelectorAll(".language-menu a")) link.href = update(link.href);
    if (location.protocol !== "file:" && (example || new URLSearchParams(location.search).has("example"))) {
      const url = update(location.href);
      if (url !== location.href) history.replaceState(history.state, "", url);
    }
  }
  function setupExamples(onChoose) {
    const open = $("try-example");
    const dialog = el("dialog", "example-dialog");
    const header = el("header");
    const title = el("h2", "", t.examples.choose);
    title.id = "choose-example";
    dialog.setAttribute("aria-labelledby", title.id);
    const close = el("button", "close-example");
    close.type = "button";
    close.setAttribute("aria-label", t.examples.close);
    close.append(icon("close"));
    close.addEventListener("click", () => dialog.close());
    header.append(title, close);
    dialog.append(header);
    for (const kind of examples) {
      const item = el("button", "example-choice");
      item.type = "button";
      item.dataset.example = kind;
      const text = el("span", "", t.examples[kind] || VersionReport.t[kind]);
      if (kind === "compare") text.append(el("small", "", VersionReport.t.sampleNote));
      const symbol = { pdf: "pages", fields: "json" }[kind] || kind;
      item.append(icon(symbol), text, icon("arrow"));
      item.addEventListener("click", () => {
        dialog.close();
        onChoose(kind);
      });
      dialog.append(item);
    }
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        dialog.close();
    });
    document.body.append(dialog);
    open.setAttribute("aria-haspopup", "dialog");
    open.addEventListener("click", () => dialog.showModal());
    const example = new URLSearchParams(location.search).get("example");
    if (examples.includes(example)) onChoose(example);
  }

  function init() {
    const print = el("button", "button secondary");
    print.id = "print-report";
    print.type = "button";
    print.title = t.printHint;
    print.setAttribute("aria-label", t.printHint);
    print.append(icon("printer"), el("span", "", t.print));
    print.addEventListener("click", () => window.print());
    $("save-report").after(print);

    const masthead = el("div", "print-masthead");
    const logo = el("img");
    logo.alt = "Atelance Verify";
    logo.src = "/brand-light.svg?v=1.5.0";
    masthead.append(logo, el("bdi", "", "verify.atelance.com"));
    $("single-details").before(masthead);

    const newButton = $("new-file");
    newButton.append(icon("plus"), t.newFile);
    const copy = $("copy-hash");
    copy.replaceChildren(icon("copy"), el("span", "copy-label", t.copy));
    $("hash-title").append(icon("fingerprint"), t.digest);
    $("expected").placeholder = t.paste;
    for (const id of ["save-report", "save-readable-report"]) $(id).prepend(icon("download"));
  }
  return {
    init,
    icon,
    copy: t.copy,
    exampleTitle: t.examples.title,
    setupExamples,
    syncExample,
    lineSummary(file) {
      if (file.lines == null) return "";
      const info = describe(file);
      const text = t.lines + " " + info.lines;
      return !file.json || file.json === "not_json"
        ? text
        : [text, "JSON " + info.json, info.detail].filter(Boolean).join(" · ");
    },
    format: (file) => describe(file).format,
    facts,
    render,
    finding,
    cancel: t.cancel,
    aborted: t.aborted,
    notice: t.notice,
    prompt: t.prompt,
    readError: t.readError,
    pageLabel: t.page,
  };
})();
