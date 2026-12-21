/* Atelance Verify · Local version comparison */
"use strict";
const VersionReport = (() => {
  const labels = {
    tr: {
      readError: "Sürümlerden biri okunamadı. İki sürümü kontrol edip yeniden dene.",
      files: "Dosyalar",
      paste: "Metin yapıştır",
      before: "Önceki",
      after: "Yeni",
      swap: "Sürümlerin yerini değiştir",
      pasteHint: "Her iki alana metin veya JSON yapıştır.",
      compareText: "Metinleri karşılaştır",
      compareWith: "İkinci dosyayla karşılaştır",
      compare: "İki PDF teklifi karşılaştır",
      fields: "JSON alanlarını karşılaştır",
      sampleNote: "Fiyat ve teslim tarihi nasıl değişti?",
      copyExample: "Örnek bağlantısını kopyala",
      start: "Yeni karşılaştırma",
      pdf: "PDF karşılaştırması",
      json: "JSON alanları",
      text: "Satır farkları",
      changed: "Değişen",
      added: "Eklenen",
      removed: "Silinen",
      all: "Tümü",
      filter: "Farklarda ara",
      noMatches: "Bu filtreyle eşleşen fark yok.",
      line: "Satır",
      same: "İçerikler aynı",
      different: "İçerikler farklı",
      sameData: "Karşılaştırılan veriler aynı, ancak dosyaların SHA-256 değerleri farklı.",
      pdfNote:
        "Yalnızca gömülü metin karşılaştırılır. Görseller ve sayfa düzeni incelenmez. Satır konumları yaklaşıktır.",
      partial: "Bazı sayfalarda okunabilir metin yok. Sonuç yalnızca okunabilen bölümleri kapsıyor.",
      jsonNote:
        "Nesne anahtarlarının sırası ve biçimleme boşlukları dikkate alınmaz. Diziler konuma göre karşılaştırılır. Sayıların yazımı korunur.",
      raw: "Yinelenen anahtarlar veya yapı sınırı nedeniyle JSON satır satır karşılaştırıldı.",
      limit: "Ayrıntılı fark sınırı aşıldı. SHA-256 değerleri karşılaştırıldı.",
      unavailable:
        "PDF’lerden en az birinin metni okunamadı. Kilitli belgelerde ve taramalarda yalnızca SHA-256 karşılaştırılabilir.",
      binary: "Bu dosyalar için metin önizlemesi yok. SHA-256 değerleri karşılaştırıldı.",
      details: "Dosya parmak izleri",
      privacy:
        "İndirilen özet dosya adlarını ve parmak izlerini içerir. Metin ve JSON alanları cihazında kalır.",
      sizeHint: "Her alana en çok 1 MiB metin veya JSON yapıştırabilirsin.",
      swapDone: "Sürümlerin yeri değişti.",
      textLimit: "Metin çok uzun. Her alana en fazla 1 MiB yapıştır.",
    },
    en: {
      readError: "Could not read one of the versions. Check both inputs and try again.",
      files: "Files",
      paste: "Paste text",
      before: "Before",
      after: "After",
      swap: "Swap versions",
      pasteHint: "Paste text or JSON on both sides.",
      compareText: "Compare text",
      compareWith: "Compare with another file",
      compare: "Compare two PDF quotes",
      fields: "Compare JSON fields",
      sampleNote: "How did the price and delivery date change?",
      copyExample: "Copy example link",
      start: "New comparison",
      pdf: "PDF comparison",
      json: "JSON fields",
      text: "Line changes",
      changed: "Changed",
      added: "Added",
      removed: "Removed",
      all: "All",
      filter: "Search changes",
      noMatches: "No changes match these filters.",
      line: "Line",
      same: "Identical content",
      different: "Different content",
      sameData: "The compared data matches, but the files have different SHA-256 digests.",
      pdfNote:
        "Only embedded text is compared. Images and layout are excluded. Line positions are approximate.",
      partial: "Some pages have no readable text. The result covers only readable sections.",
      jsonNote:
        "Object key order and formatting whitespace are ignored. Arrays are compared by index. Number notation is preserved.",
      raw: "Duplicate keys or structural limits required a line comparison.",
      limit: "Detailed comparison limits exceeded. SHA-256 digests were compared.",
      unavailable:
        "Text could not be read from at least one PDF. Only digests can be compared for locked or scanned files.",
      binary: "No text preview for these files. SHA-256 digests were compared.",
      details: "File fingerprints",
      privacy: "The summary includes names and digests. Text and JSON fields stay on this device.",
      sizeHint: "Paste up to 1 MiB of text or JSON per field.",
      swapDone: "Versions swapped.",
      textLimit: "Text too long. Paste up to 1 MiB per field.",
    },
    de: {
      readError:
        "Eine Version konnte nicht gelesen werden. Prüfen Sie beide Eingaben und versuchen Sie es erneut.",
      files: "Dateien",
      paste: "Text einfügen",
      before: "Vorher",
      after: "Nachher",
      swap: "Versionen tauschen",
      pasteHint: "Auf beiden Seiten Text oder JSON einfügen.",
      compareText: "Texte vergleichen",
      compareWith: "Mit einer zweiten Datei vergleichen",
      compare: "Zwei PDF-Angebote vergleichen",
      fields: "JSON-Felder vergleichen",
      sampleNote: "Was hat sich bei Preis und Liefertermin geändert?",
      copyExample: "Beispiellink kopieren",
      start: "Neuer Vergleich",
      pdf: "PDF-Vergleich",
      json: "JSON-Felder",
      text: "Zeilenvergleich",
      changed: "Geändert",
      added: "Neu",
      removed: "Entfernt",
      all: "Alle",
      filter: "Änderungen suchen",
      noMatches: "Keine passenden Änderungen.",
      line: "Zeile",
      same: "Identischer Inhalt",
      different: "Unterschiedlicher Inhalt",
      sameData: "Die verglichenen Daten stimmen überein. Die SHA-256-Werte der Dateien unterscheiden sich.",
      pdfNote:
        "Nur eingebetteter Text wird verglichen. Bilder und Layout sind ausgenommen. Zeilenangaben sind Näherungswerte.",
      partial: "Einige Seiten enthalten keinen lesbaren Text. Das Ergebnis umfasst nur lesbare Abschnitte.",
      jsonNote:
        "Schlüsselreihenfolge und Formatierung werden ignoriert. Arrays werden nach Index verglichen. Die Schreibweise von Zahlen bleibt erhalten.",
      raw: "Wegen doppelter Schlüssel oder Strukturgrenzen wurde zeilenweise verglichen.",
      limit: "Limit für Detailvergleich erreicht. SHA-256-Werte wurden verglichen.",
      unavailable:
        "Mindestens ein PDF enthält keinen lesbaren Text. Bei gesperrten Dateien oder Scans ist nur ein Hashvergleich möglich.",
      binary: "Keine Textvorschau verfügbar. SHA-256-Werte wurden verglichen.",
      details: "Datei-Fingerabdrücke",
      privacy: "Der Export enthält Namen und Prüfsummen. Text und JSON-Felder bleiben auf diesem Gerät.",
      sizeHint: "Pro Feld bis zu 1 MiB Text oder JSON einfügen.",
      swapDone: "Versionen getauscht.",
      textLimit: "Text zu lang. Pro Feld höchstens 1 MiB einfügen.",
    },
    fr: {
      readError: "Impossible de lire l’une des versions. Vérifiez les deux et réessayez.",
      files: "Fichiers",
      paste: "Coller du texte",
      before: "Avant",
      after: "Après",
      swap: "Inverser les versions",
      pasteHint: "Collez du texte ou du JSON des deux côtés.",
      compareText: "Comparer les textes",
      compareWith: "Comparer avec un autre fichier",
      compare: "Comparer deux devis PDF",
      fields: "Comparer des champs JSON",
      sampleNote: "Le prix et la date de livraison ont-ils changé ?",
      copyExample: "Copier le lien de l’exemple",
      start: "Nouvelle comparaison",
      pdf: "Comparaison de PDF",
      json: "Champs JSON",
      text: "Lignes modifiées",
      changed: "Modifiés",
      added: "Ajouts",
      removed: "Retraits",
      all: "Tous",
      filter: "Rechercher dans les écarts",
      noMatches: "Aucun écart pour ces filtres.",
      line: "Ligne",
      same: "Contenu identique",
      different: "Contenu différent",
      sameData: "Les données comparées sont identiques, mais les empreintes SHA-256 diffèrent.",
      pdfNote:
        "Seul le texte intégré est comparé. Les images et la mise en page sont exclues. Les numéros de ligne sont approximatifs.",
      partial: "Certaines pages ne contiennent aucun texte lisible. La comparaison est partielle.",
      jsonNote:
        "L’ordre des clés et les espaces de mise en forme sont ignorés. Les tableaux sont comparés par indice. La notation des nombres est conservée.",
      raw: "Comparaison par ligne en raison de clés en double ou de limites de structure.",
      limit: "Limite du détail dépassée. Les empreintes SHA-256 ont été comparées.",
      unavailable:
        "Le texte d’au moins un PDF est illisible. Seules les empreintes des scans ou des fichiers verrouillés sont comparées.",
      binary: "Aucun aperçu du texte. Les empreintes SHA-256 ont été comparées.",
      details: "Empreintes des fichiers",
      privacy:
        "Le résumé contient les noms et les empreintes. Le texte et les champs JSON restent sur cet appareil.",
      sizeHint: "Collez jusqu’à 1 Mio de texte ou de JSON par champ.",
      swapDone: "Versions inversées.",
      textLimit: "Texte trop long. Collez au maximum 1 Mio par champ.",
    },
    es: {
      readError: "No se pudo leer una de las versiones. Revisa ambas e inténtalo de nuevo.",
      files: "Archivos",
      paste: "Pegar texto",
      before: "Antes",
      after: "Después",
      swap: "Intercambiar versiones",
      pasteHint: "Pega texto o JSON en los dos campos.",
      compareText: "Comparar textos",
      compareWith: "Comparar con otro archivo",
      compare: "Comparar dos presupuestos PDF",
      fields: "Comparar campos JSON",
      sampleNote: "¿Qué cambió en el precio y la fecha de entrega?",
      copyExample: "Copiar enlace del ejemplo",
      start: "Nueva comparación",
      pdf: "Comparación de PDF",
      json: "Campos JSON",
      text: "Cambios por línea",
      changed: "Cambios",
      added: "Añadidos",
      removed: "Eliminados",
      all: "Todos",
      filter: "Buscar en los cambios",
      noMatches: "No hay cambios con estos filtros.",
      line: "Línea",
      same: "Contenido idéntico",
      different: "Contenido diferente",
      sameData: "Los datos comparados coinciden, pero las huellas SHA-256 difieren.",
      pdfNote:
        "Se compara solo el texto incrustado. Se omiten las imágenes y el diseño. Las líneas son aproximadas.",
      partial: "Hay páginas sin texto legible. El resultado solo incluye las secciones legibles.",
      jsonNote:
        "Se ignoran el orden de las claves y los espacios de formato. Se comparan las matrices por índice y se conserva la notación numérica.",
      raw: "Se compararon líneas por claves duplicadas o límites de estructura.",
      limit: "Se superó el límite del detalle. Se compararon las huellas SHA-256.",
      unavailable:
        "No se pudo leer el texto de algún PDF. En archivos bloqueados o escaneados solo se comparan las huellas.",
      binary: "No hay vista previa del texto. Se compararon las huellas SHA-256.",
      details: "Huellas de los archivos",
      privacy: "El resumen incluye nombres y huellas. El texto y los campos JSON se quedan en el dispositivo.",
      sizeHint: "Pega hasta 1 MiB de texto o JSON en cada campo.",
      swapDone: "Versiones intercambiadas.",
      textLimit: "Texto demasiado largo. Pega hasta 1 MiB por campo.",
    },
    ar: {
      readError: "تعذرت قراءة إحدى النسختين. تحقّق من النسختين وحاول مرة أخرى.",
      files: "ملفات",
      paste: "لصق نص",
      before: "قبل",
      after: "بعد",
      swap: "تبديل النسختين",
      pasteHint: "ألصق النص أو JSON في كلا الحقلين.",
      compareText: "مقارنة النصوص",
      compareWith: "مقارنة بملف آخر",
      compare: "مقارنة عرضَي سعر بصيغة PDF",
      fields: "مقارنة حقول JSON",
      sampleNote: "ما الذي تغيّر في السعر وموعد التسليم؟",
      copyExample: "نسخ رابط المثال",
      start: "مقارنة جديدة",
      pdf: "مقارنة ملفات PDF",
      json: "حقول JSON",
      text: "الفروق بين الأسطر",
      changed: "تعديل",
      added: "إضافة",
      removed: "حذف",
      all: "الكل",
      filter: "بحث في التغييرات",
      noMatches: "لا توجد فروق تطابق خيارات التصفية.",
      line: "سطر",
      same: "المحتوى متطابق",
      different: "المحتوى مختلف",
      sameData: "البيانات المقارنة متطابقة، لكن بصمتَي SHA-256 مختلفتان.",
      pdfNote: "تقتصر المقارنة على النص المضمّن. لا تشمل الصور والتنسيق. أرقام الأسطر تقريبية.",
      partial: "لا تتضمن بعض الصفحات نصًا مقروءًا. تشمل النتيجة الأجزاء المقروءة فقط.",
      jsonNote: "يُتجاهل ترتيب المفاتيح ومسافات التنسيق. تُقارن المصفوفات حسب موضع العنصر وتُحفظ صيغة الأرقام.",
      raw: "تمت المقارنة سطرًا بسطر لتكرار المفاتيح أو تجاوز حدود البنية.",
      limit: "تجاوز النص حدود المقارنة المفصّلة. تمت مقارنة بصمتَي SHA-256.",
      unavailable:
        "تعذرت قراءة نص أحد الملفين على الأقل. تقتصر المقارنة في الملفات المقفلة أو الممسوحة على البصمات.",
      binary: "معاينة النص غير متوفرة. تمت مقارنة بصمتَي SHA-256.",
      details: "بصمات الملفات",
      privacy: "يتضمن الملخص الأسماء والبصمات. تبقى النصوص وحقول JSON على جهازك.",
      sizeHint: "الصق حتى 1 MiB من النص أو JSON في كل حقل.",
      swapDone: "تم تبديل النسختين.",
      textLimit: "النص طويل جدًا. الحد الأقصى هو 1 MiB لكل حقل.",
    },
    zh: {
      readError: "无法读取其中一个版本。请检查两个版本后重试。",
      files: "文件",
      paste: "粘贴文本",
      before: "旧版",
      after: "新版",
      swap: "交换版本",
      pasteHint: "请在两侧粘贴文本或 JSON。",
      compareText: "比较文本",
      compareWith: "与其他文件比较",
      compare: "比较两份 PDF 报价单",
      fields: "比较 JSON 字段",
      sampleNote: "价格和交付日期发生了哪些变化？",
      copyExample: "复制示例链接",
      start: "新建比较",
      pdf: "PDF 比较",
      json: "JSON 字段",
      text: "行差异",
      changed: "已修改",
      added: "已添加",
      removed: "已删除",
      all: "全部",
      filter: "搜索差异",
      noMatches: "没有符合筛选条件的差异。",
      line: "行",
      same: "内容一致",
      different: "内容不同",
      sameData: "比较的数据相同，但文件的 SHA-256 摘要不同。",
      pdfNote: "仅比较嵌入文本，不检查图片和版式。行号仅供参考。",
      partial: "部分页面没有可读文本。结果仅涵盖可读部分。",
      jsonNote: "忽略对象键的顺序和格式空白。按索引比较数组，保留数字的书写形式。",
      raw: "存在重复键或超出结构限制，已改为逐行比较。",
      limit: "超出详细比较限制，已比较 SHA-256 摘要。",
      unavailable: "至少一份 PDF 无法读取文本。加密或扫描文件只能比较摘要。",
      binary: "无法预览文本，已比较 SHA-256 摘要。",
      details: "文件指纹",
      privacy: "导出的摘要包含文件名和摘要值。文本和 JSON 字段保留在本设备上。",
      sizeHint: "每个输入框最多可粘贴 1 MiB 文本或 JSON。",
      swapDone: "已交换版本。",
      textLimit: "文本过长。每栏最多粘贴 1 MiB。",
    },
  };
  const lang = document.documentElement.lang.split("-")[0];
  const t = labels[lang] || labels.en;
  const number = new Intl.NumberFormat(lang);
  const fmt = (value) => number.format(value);
  const $ = (id) => document.getElementById(id);
  const icon = FileReport.icon;
  const visible = VerifyEngine.visible;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(label, cls, symbol) {
    const node = el("button", cls);
    node.type = "button";
    if (symbol) node.append(icon(symbol));
    node.append(el("span", "", label));
    return node;
  }

  function tooLong(value) {
    return value.length > 1048576 || new Blob([value]).size > 1048576;
  }

  function setup({ changed, demo, swapFiles }) {
    const panel = $("files-panel");
    const pickers = panel.querySelector(".folder-grid");
    const prompt = panel.querySelector(".panel-description");
    const toolbar = el("div", "version-tools");
    const choices = el("div", "version-choices");
    const files = button(t.files, "", "pages");
    const paste = button(t.paste, "", "lines");
    files.id = "version-files";
    paste.id = "version-paste";
    const swap = button(t.swap, "version-swap", "compare");
    swap.id = "version-swap";
    swap.title = t.swap;
    const sample = button(t.compare, "version-sample", "arrow");
    sample.id = "version-sample";
    choices.append(files, paste);
    toolbar.append(choices, swap);
    const editor = el("div", "version-editor");
    const group = el("div", "folder-grid");
    const updateMetrics = [];
    const text = [t.before, t.after].map((name, i) => {
      const label = el("div", "version-field");
      const caption = el("label", "", name);
      const metrics = el("output", "version-metrics");
      const field = el("textarea");
      field.dir = "auto";
      field.id = i ? "text-new" : "text-old";
      field.autocomplete = "off";
      field.setAttribute("autocorrect", "off");
      field.autocapitalize = "off";
      field.spellcheck = false;
      field.rows = 5;
      caption.htmlFor = field.id;
      metrics.setAttribute("for", field.id);
      metrics.id = field.id + "-metrics";
      field.setAttribute("aria-describedby", metrics.id);
      let timer;
      function measure() {
        const value = field.value;
        if (!value || tooLong(value)) {
          metrics.textContent = "";
          return;
        }
        const facts = VerifyEngine.jsonSyntax(value);
        if (facts.json === "invalid" && !/^\s*[[{]/.test(value)) facts.json = "not_json";
        metrics.dataset.status = facts.json;
        metrics.textContent = FileReport.lineSummary({ ...facts, lines: VerifyEngine.countLines(value) });
      }
      updateMetrics.push(measure);
      field.addEventListener("paste", (event) => {
        const pasted = event.clipboardData?.getData("text/plain");
        if (!pasted) return;
        const { value, selectionStart, selectionEnd } = field;
        if (
          pasted.length > 1048576 ||
          tooLong(value.slice(0, selectionStart) + pasted.replace(/\r\n?/g, "\n") + value.slice(selectionEnd))
        ) {
          event.preventDefault();
          $("review-message").textContent = t.textLimit;
          $("review-message").dataset.error = "true";
          metrics.textContent = t.textLimit;
          metrics.dataset.status = "invalid";
        }
      });
      field.addEventListener("input", () => {
        changed();
        clearTimeout(timer);
        timer = setTimeout(measure, 180);
      });
      label.append(caption, field, metrics);
      group.append(label);
      return field;
    });
    editor.append(group, el("p", "fine", t.sizeHint));
    panel.prepend(toolbar);
    panel.append(editor, sample);
    function select(isText) {
      files.setAttribute("aria-pressed", String(!isText));
      paste.setAttribute("aria-pressed", String(isText));
      pickers.hidden = prompt.hidden = isText;
      editor.hidden = !isText;
      sample.lastElementChild.textContent = isText ? t.fields : t.compare;
    }
    files.addEventListener("click", () => {
      select(false);
      changed();
    });
    paste.addEventListener("click", () => {
      select(true);
      changed();
    });
    swap.addEventListener("click", () => {
      if (!editor.hidden) {
        [text[0].value, text[1].value] = [text[1].value, text[0].value];
        updateMetrics.forEach((measure) => measure());
      } else swapFiles();
      changed();
      $("review-message").textContent = t.swapDone;
    });
    sample.addEventListener("click", () => demo(editor.hidden ? "compare" : "fields"));
    select(false);
    return {
      controls: [files, paste, swap, sample, ...text],
      isText: () => !editor.hidden,
      hasText: () => text.some((field) => field.value.length > 0),
      useFiles: () => select(false),
      refresh() {
        swap.disabled = editor.hidden
          ? !$("files-old").files.length && !$("files-new").files.length
          : !text.some((field) => field.value.length);
      },
      missing() {
        if (text.some((field) => !field.value)) return t.pasteHint;
        if (text.some((field) => tooLong(field.value))) return t.textLimit;
        return "";
      },
      clear() {
        for (const field of text) field.value = "";
        updateMetrics.forEach((measure) => measure());
      },
      asFiles: () =>
        text.map((field, i) => new File([field.value], i ? "v2.txt" : "v1.txt", { type: "text/plain" })),
    };
  }

  function compareFromSingle(choose) {
    const trigger = button(t.compareWith, "version-compare-with", "compare");
    trigger.id = "compare-with";
    trigger.append(icon("arrow"));
    trigger.addEventListener("click", choose);
    $("single-details").querySelector(".measurements").after(trigger);
  }

  function share(example) {
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("example", example);
    const row = el("div", "version-link");
    const trigger = button(t.copyExample, "", "link");
    const fallback = el("a", "", url.href);
    fallback.dir = "ltr";
    fallback.hidden = true;
    fallback.href = url.href;
    trigger.setAttribute("aria-live", "polite");
    let timer;
    trigger.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        trigger.lastChild.textContent = $("review-controls").dataset.copied;
        clearTimeout(timer);
        timer = setTimeout(() => {
          trigger.lastChild.textContent = t.copyExample;
        }, 2300);
      } catch {
        fallback.hidden = false;
        fallback.focus();
        window.getSelection().selectAllChildren(fallback);
      }
    });
    row.append(trigger, fallback);
    return row;
  }

  function fileNames(summary, size) {
    const bar = el("div", "version-files");
    for (const side of ["before", "after"]) {
      const file = summary[side];
      const cell = el("div", "version-file");
      const name = el("bdi", "", visible(file.name));
      name.title = name.textContent;
      const caption = el("span", "", t[side]);
      caption.append(" · ", el("bdi", "", size(file.size)));
      cell.append(icon("pages"), caption, name);
      cell.append(el("small", "", file.lines != null ? FileReport.lineSummary(file) : FileReport.format(file)));
      bar.append(cell);
    }
    return bar;
  }

  function fingerprints(summary, copy) {
    const detail = el("details", "version-digests");
    detail.open = summary.method === "bytes";
    detail.append(el("summary", "", t.details + " · SHA-256"));
    for (const side of ["before", "after"]) {
      const value = el("code", "", summary[side].sha256);
      value.dir = "ltr";
      value.translate = false;
      const holder = el("div");
      const action = button(FileReport.copy, "", "copy");
      action.lastChild.className = "copy-label";
      action.setAttribute("aria-label", t[side] + " SHA-256 · " + FileReport.copy);
      copy(action, () => value);
      holder.append(el("span", "", t[side]), value, action);
      detail.append(holder);
    }
    return detail;
  }

  const pageSize = 10;
  function reviewRows(edits, counts, describeEdit, previous, next) {
    const main = el("div", "version-review");
    const filter = el("div", "version-toolbar");
    const kinds = el("div", "version-filters");
    const options = ["all", "changed", "added", "removed"].map((kind) => {
      const choice = button(t[kind]);
      choice.dataset.kind = kind;
      choice.append(el("bdi", "", fmt(kind === "all" ? edits.length : counts[kind])));
      choice.addEventListener("click", () => {
        selected = kind;
        apply();
      });
      kinds.append(choice);
      return choice;
    });
    const find = el("label", "version-search");
    const search = el("input");
    search.type = "search";
    search.placeholder = t.filter;
    search.setAttribute("aria-label", t.filter);
    search.autocomplete = "off";
    search.maxLength = 256;
    search.spellcheck = false;
    search.setAttribute("autocorrect", "off");
    search.addEventListener("input", apply);
    find.append(icon("search"), search);
    filter.append(kinds, find);

    const list = el("ol", "version-edits");
    list.tabIndex = -1;
    const pages = el("div", "version-pages");
    const back = button(previous);
    const forward = button(next);
    const position = el("output");
    pages.append(back, position, forward);
    const status = el("output", "sr");
    main.append(filter, list, pages, status);
    let active = edits,
      selected = "all",
      page = 0;

    function show(focus) {
      const start = page * pageSize;
      const end = Math.min(active.length, start + pageSize);
      list.replaceChildren();
      list.start = start + 1;
      if (!active.length) list.append(el("li", "version-empty", t.noMatches));
      for (const edit of active.slice(start, end)) list.append(editItem(edit, describeEdit));
      position.textContent = fmt(start + 1) + "–" + fmt(end) + " / " + fmt(active.length);
      status.textContent = active.length ? t[selected] + " · " + position.textContent : t.noMatches;
      pages.hidden = active.length <= pageSize;
      back.disabled = !page;
      forward.disabled = end >= active.length;
      if (focus) {
        list.focus({ preventScroll: true });
        main.scrollIntoView({ behavior: "instant", block: "start" });
      }
    }
    function apply() {
      page = 0;
      for (const option of options)
        option.setAttribute("aria-pressed", String(option.dataset.kind === selected));
      const term = search.value.trim().toLocaleLowerCase(lang);
      active = edits.filter(
        (edit) =>
          (selected === "all" || edit.kind === selected) &&
          (!term ||
            [edit.path, edit.before?.text, edit.after?.text].some((value) =>
              value?.toLocaleLowerCase(lang).includes(term),
            )),
      );
      show(false);
    }
    back.addEventListener("click", () => {
      page--;
      show(true);
    });
    forward.addEventListener("click", () => {
      page++;
      show(true);
    });
    apply();
    return main;
  }

  function editItem(edit, describeEdit) {
    const item = el("li", "version-edit");
    item.dataset.kind = edit.kind;
    const top = el("div", "version-locus");
    const path = edit.path && el("code", "", visible(edit.path));
    if (path) {
      path.dir = "ltr";
      top.append(path);
    }
    const location = (row) => {
      if (!row?.line) return "";
      const prefix = row.page ? FileReport.pageLabel + " " + fmt(row.page) + "  ·  " : "";
      return prefix + t.line + " " + fmt(row.line);
    };
    const from = location(edit.before),
      to = location(edit.after);
    if (!path) top.append(el("span", "", from && to && from !== to ? from + " → " + to : from || to));
    const { words, delta } = edit.kind === "changed" ? describeEdit(edit, lang) : {};
    const kind = el("span", "version-kind", t[edit.kind]);
    if (delta) {
      const amount = el("bdi", "version-delta", delta);
      amount.dir = "ltr";
      kind.append(" · ", amount);
    }
    top.append(kind);
    item.append(top);
    for (const [index, side] of ["before", "after"].entries()) {
      const row = edit[side];
      if (!row) continue;
      const cell = el("div", "version-value " + side);
      cell.append(el("span", "sr", t[side] + " "), el("span", "version-sign", index ? "+" : "−"));
      const line = el("bdi");
      line.translate = false;
      if (words) {
        for (const part of words[index]) {
          const text = visible(part.text);
          line.append(part.mark ? el("mark", "", text) : text);
        }
      } else line.append(el("mark", "", visible(row.text)));
      if (row.ending && (edit.before?.ending !== edit.after?.ending || !row.text)) {
        line.append(" ", el("small", "version-ending", row.ending));
      }
      if (row.text.length > 500) cell.tabIndex = 0;
      cell.append(line);
      item.append(cell);
    }
    return item;
  }

  function title(summary) {
    return summary.identical ? t.same : t[summary.method] || t.different;
  }
  function notes(summary) {
    const lines = [];
    if (summary.reason) lines.push(t[summary.reason] || t.binary);
    if (summary.method === "pdf") lines.push(t.pdfNote);
    if (summary.method === "json") lines.push(t.jsonNote);
    return lines;
  }
  // Print from the same allowlisted fields as downloads, even if filters
  // or a collapsed fingerprints panel would hide part of the comparison.
  function printSummary(summary) {
    const panel = el("div", "version-print");
    if (summary.counts) {
      const counts = Object.entries(summary.counts).map(([kind, value]) => t[kind] + " " + fmt(value));
      panel.append(el("p", "", counts.join("  ·  ")));
    }
    for (const side of ["before", "after"]) {
      const hash = el("code", "", summary[side].sha256);
      hash.dir = "ltr";
      panel.append(el("p", "", t[side] + " · SHA-256"), hash);
    }
    return panel;
  }

  function render(
    { summary, edits },
    { container, example, size, copy, previous, next, describeEdit, restart },
  ) {
    const head = el("div", "version-heading");
    const caption = el("div", "version-kicker");
    const brand = el("span", "", "Atelance Verify");
    brand.translate = false;
    if (example) brand.append(el("small", "", FileReport.exampleTitle));
    caption.append(brand);
    const reset = button(t.start, "version-reset", "plus");
    reset.addEventListener("click", restart);
    head.append(caption, reset);
    const titleNode = $("result-title");
    titleNode.textContent = title(summary);
    titleNode.before(head);
    head.id = "version-heading";
    const box = fileNames(summary, size);
    container.append(box);
    if (summary.reason === "partial") container.append(el("p", "version-alert", t.partial));
    if (edits.length) container.append(reviewRows(edits, summary.counts, describeEdit, previous, next));
    else if (summary.counts) container.append(el("p", "version-equivalent", t.sameData));
    for (const line of notes(summary)) {
      if (line !== t.partial) container.append(el("p", "version-note", line));
    }
    container.append(fingerprints(summary, copy), printSummary(summary));
    if (example) container.append(share(example));
  }

  function asText(summary, example) {
    const lines = ["Atelance Verify", title(summary)];
    if (example) lines.push(FileReport.exampleTitle);
    for (const side of ["before", "after"]) {
      const file = summary[side];
      lines.push("", t[side], visible(file.name), String(file.size) + " B");
      lines.push(file.lines != null ? FileReport.lineSummary(file) : FileReport.format(file));
      lines.push("SHA-256 " + file.sha256);
    }
    if (summary.counts) {
      if (!Object.values(summary.counts).some(Boolean)) lines.push(t.sameData);
      for (const [kind, value] of Object.entries(summary.counts)) lines.push(t[kind] + " " + fmt(value));
    }
    return lines.concat("", notes(summary)).join("\r\n") + "\r\n";
  }
  return { t, setup, compareFromSingle, render, asText };
})();
