/*
 * What programs and people say about a file that isn't what it should be.
 *
 * "Expected: A, actual: B." Package managers and installers print both values if they refuse a download, and the second
 * one is that of the wrong file. Read like any other value, it would vouch for this very file. So in such a text only a
 * value counts that the file should have had. If nobody can tell what a value is, it neither approves a file nor refuses it.
 *
 * Texts come from outside, so every pattern takes time in proportion to their length, and none looks behind itself.
 */
import { isFile, valuesIn } from "./checksum.mjs?v=36480407";

// ---- words ----
// "HATALI" is "hatali" for a pattern that ignores capitals.
const any = (...words) => words.join("|").replace(/ /g, "\\s{1,8}").replace(/ı(?!i\])/g, "[ıi]"), whole = "(?![\\p{L}\\p{N}])";
/** What stands before the value a file should have */
const DUE = any("expected", "(?:should|must|needs? to|ought to) (?:be|have(?: been)?)", "(?:doit|devait|devrait) être", "deb(?:e|ía|ería) ser", "portfile checksum", "erwartete?[nrs]?", "attendue?s?", "esperad[oa]s?", "(?:se )?esperaba", "beklenen", "olması gereken", "doğrusu", "beklediğim", "(?:و)?المتوقعة?", "(?:و)?يجب أن (?:يكون|تكون)"), DUE_ASIAN = "预期|期望|应为|应该[是为]";
/** What stands before the value a program has found */
const FOUND = any("unexpected", "actual(?:ly)?", "calculated", "computed", "obtained", "distfile checksum", "but (?:found|is|was|has|have|got)", "(?:it|checksum|hash|digest|value) was",
  "has (?:[^\\s,.]{1,20} ){0,3}(?:checksum|hash|digest|sha-?\\d+|md5)", "(?:tatsächlich|berechnet|erhalten|ermittelt|empfangen)(?:e[nrs]?)?", "réel(?:le)?", "calculée?", "reçue?", "obtenue?", "(?:calculad|obtenid|recibid)[oa]", "(?:se )?obtuvo",
  "hesaplanan", "(?:و)?الفعلية?", "(?:و)?المحسوبة?"), FOUND_ASIAN = "实际|计算(?:值|结果|得)|得到|收到";
// The next ones can be names or mean something else. They count only right beside a value: "got: …", "official SHA-256: …"
const DUE_BESIDE = any("to have", "expects?", "want(?:s|ed)?", "specified", "provided", "declared", "requested", "published", "official", "original", "correct", "right (?:one|value|checksum|hash|digest|sum)", "server", "remote", "(?:web-?|web )?site", "web", "page", "publisher", "vendor", "they say", "theirs",
    "soll(?:wert|ten?)?", "(?:\\p{L}{0,10}seite|(?:offiziell|richtig|korrekt|angegeben|veröffentlicht)(?:e[nrs]?)?)(?: (?:ist|wäre))?", "anbieters?", "herstellers?", "officiel(?:le)?", "éditeur", "(?:publi|affich|indiqu|annonc)ée?", "página", "sitio", "oficial", "correct[oa]", "editor", "(?:public|indic)ad[oa]",
    "(?:site(?:de|deki|den|nin|si|sinde|sindeki|sinden|sinin|nizde|nizdeki)|sayfa(?:da|daki|dan|nın|sı|sında|sındaki|sından|sının|nızda|nızdaki))(?: (?:bulunan|alınan|verilen|yazan|bulduğum|gördüğüm|aldığım))?", "(?:yayımlanan|yayınlanan|belirtilen)", "yayıncı(?:nın)?", "resm[iî]", "doğru", "الموقع", "الصفحة", "الناشر", "الرسمية?", "الصحيحة?"), DUE_BESIDE_ASIAN = "官网|官方|网站|网页|页面|正确|发布方",
  FOUND_BESIDE = any("got", "received", "found", "have(?=\\s?[:=]|\\s(?:sha-?\\d+:)?(?:[0-9a-f]{32}|$))", "was", "downloaded", "after (?:the )?download(?:ing)?", "your", "local", "heruntergeladen(?:e[nrs]?)?", "téléchargée?", "descargad[oa]", "ist(?:wert)?", "ihre?", "gefunden(?:e[nrs]?)?", "votre", "trouvée?", "tu", "encontrad[oa]", "gerçek", "gelen", "bulunan", "alınan", "çıkan", "indirilen", "senin", "المستلمة?");
/** What somebody calls wrong */
const WRONG = any("wrong", "incorrect", "falsch(?:e[nrs]?)?", "mauvaise?", "incorrecte", "incorrect[oa]", "yanlış", "hatalı", "الخاطئة?"), WRONG_ASIAN = "错误的?";
/** One's own value, or a wrong one */
const OWN = any("mine", "my(?: (?:file|download|copy|own))?", "(?:what )?i(?:.m)? (?:get(?:ting)?|got|have|see|find)", "gives me", "meine?[nrs]?(?: (?:datei|download))?", "bei mir", "bekomm(?:e|en)", "ich (?:habe|erhalte)", "es kommt", "mon fichier", "ma copie", "le mien", "la mienne", "chez moi", "j.obtiens", "je trouve",
  "mi (?:archivo|descarga|copia)", "el mío", "la mía", "obtengo", "me (?:da|sale)", "benim(?:ki)?(?: bulduğum)?", "bende(?:ki)?", "dosyam(?:ın)?", "indirdiğim", "bulduğum", "hesapladığım", "(?:و)?ملفي", "لدي", "عندي", "(?:و)?أحصل على", "(?:حم|نز)ّ?لته", WRONG), OWN_ASIAN = `我的|我下载|我算|我这边|下载的文件|下载后|本地|${WRONG_ASIAN}`;
/** "B instead of A": only right before the value, not in "SHA-256 instead of MD5: …" */
const INSTEAD = any("instead of", "rather than", "statt", "au lieu de", "en (?:lugar|vez) de", "بدل[اًا]{1,2} من"), INSTEAD_ASIAN = "而不是|而非";
/** "The checksum did not match A": usually the value the file should have */
const UNLIKE = any("(?:do(?:es)?|did)(?: not|n.t) (?:match|meet)");
// A word stands alone or in front of what it describes: "expected_sha256", "actualHash". In "actual.txt" it is a name.
const OPENS = "(?:^|[\\s\"'“‘«„(\\[{|*,;:!=])", ENDS = "(?=$|[\\s:=：\"'”’»)\\]}|*,;]|[._-]?(?:sha|md5|blake|hash|checksum|digest))";
const LABEL = new RegExp(`${OPENS}(?:(${DUE})|(${DUE_BESIDE})|(${FOUND})|(${FOUND_BESIDE})|(${OWN})|(${INSTEAD})|(${UNLIKE}))${ENDS}|(${DUE_ASIAN})|(${DUE_BESIDE_ASIAN})|(${FOUND_ASIAN})|(${OWN_ASIAN})|(${INSTEAD_ASIAN})`, "giu"), LABELLED = new RegExp(LABEL.source, "iu");
const KINDS = ["", "due", "due beside", "found", "found beside", "found beside own", "due instead", "unlike", "due", "due beside", "found", "found beside own", "due instead"], kindOf = (label) => KINDS[label.findIndex((part, i) => i && part !== undefined)];
const BAD = new RegExp(`^[^\\p{L}]?(?:${WRONG}|${WRONG_ASIAN})$`, "iu"), VERB = new RegExp(`(?:^|[^\\p{L}])(?:is|are|was|were|ist|sind|war(?:en)?|est|sont|était|étaient|es|son|era|eran|fue|是)(?!\\p{L})`, "iu");
/** Other words between such a word and its value: "expected checksum of the file: …" */
const PLAIN = new RegExp(`^(?:${any("an?", "ones?", "the", "of", "to", "be", "is", "was", "it", "has", "says?", "lists?", "shows?", "gives?", "states?", "by", "from", "in", "on", "at", "this", "manifest", "files?", "download", "copy", "content", "value", "weak", "sum", "checksum", "hash", "digest", "integrity", "signature",
  "\\p{L}*wert", "prüfsumme", "datei", "steht", "kommt", "kam", "hat", "zeigt", "sagt", "nennt", "aber", "ist", "wäre", "de[nmrs]", "die", "das", "empreinte", "fichier", "indique", "donne", "affiche", "annonce", "est", "l[ae]?", "d[ue]", "suma", "valor", "archivo", "pone", "dice", "muestra", "es", "el", "del",
  "dosya\\p{L}*", "değer\\p{L}*", "özet\\p{L}*", "sağlama\\p{L}*", "yazan", "yazıyor", "yer", "alan", "verdiği", "olan", "(?:ال)?قيمة", "يذكر", "يعطي", "هي")}|[写的是显示值校验哈希为上文件后算出来得给]+)$`, "iu");
/** Other words between the two values of a message: "…, but the actual checksum is …" */
const FILLS = new RegExp(`^(?:${any("but", "and", "aber", "und", "mais", "et", "pero", "se", "y", "ama", "fakat", "ve", "is", "was", "it", "an?", "the", "of", "to", "be", "error", "err", "warn(?:ing)?", "fatal", "weak", "file", "sums?", "checksums?", "hash(?:es)?", "digests?", "integrity", "signature", "values?",
  "wert", "prüfsumme", "empreinte", "valeur", "valor", "suma", "huella", "değer\\p{L}*", "özet\\p{L}*", "(?:ال)?قيمة")}|值)$`, "iu");
/** "Expected: A or B" */
const ALSO = /^(?:or|and|oder|und|ou|et|o|y|veya|ve)$/i;
/** "The checksum of tool.zip does not match", "La suma no coincide con": What stands behind these words is the right value. But "tool.zip: does not match" can be a line of a log. */
const TOWARDS = new RegExp(`(?:[\\p{L}\\p{N}\\u0002)\\]"'”’»][\\s"'”’»)]{1,8}(?:do(?:es)?|did)(?:\\s{1,8}not|n.t)\\s{1,8}(?:match|meet|equal)|(?:^|[^\\p{L}])(?:${any("(?:differs?|differed|different|deviates?) (?:from|to|than)", "not (?:equal|identical|the same as) to", "stimmt nicht (?:überein )?mit", "weicht (?:ab )?von", "entspricht nicht(?: de[mr])?", "ne correspond(?:ent)? pas (?:à|avec|au)", "diffère de", "no (?:coincide|corresponde) (?:con|a)", "difiere de", "difieren de", "es (?:diferente|distint[oa]) (?:de|a)", "لا [تي](?:ت)?طابق(?: مع)?", "[تي]ختلف عن")})|[与和跟])(?:\\s{1,8}(?:the|sha-?\\d+|sum|checksum|hash|digest|value|on|website|site|page|de[mrn]|die|das|la|le|el|wert|prüfsumme|valeur|valor|suma|empreinte|somme)){0,6}$`, "iu");
/** The same as a sign: "sha256(tool.zip) != A" */
const UNEQUAL = /(?:!==?|≠|=\/=|<>)[\s"'“‘«([]{0,4}$/;
/** The same in Turkish: "Dosyanın özeti A ile eşleşmiyor", "A değerinden farklı" */
const AWAY = /^["'”’»)\]]{0,2}\s{1,8}(?:ile|değeriyle|değerine|değerinden)\s/iu;
/** Whether a text has only such words. The names of algorithms and endings as in "SHA-256'sı" may be there too. */
const only = (words, text) => (text.replace(/([\p{L}\p{N}])['’]\p{L}{1,4}(?![\p{L}\p{N}])/gu, "$1").replace(/(?:sha-?\d+(?:[-/]\d+)?|md5)(?:sum)?|blake\w*/gi, " ").match(/[\p{L}\p{N}]+/gu) || []).every((word) => words.test(word));

/** The head of a table that has lost its lines: "File Expected Actual tool.zip …" */
const HEADS = new RegExp(`(?:${DUE})[^\\p{L}\\p{N}]{1,200}(?:${FOUND}|${FOUND_BESIDE})${whole}|(?:${FOUND}|${FOUND_BESIDE})[^\\p{L}\\p{N}]{1,200}(?:${DUE})${whole}`, "iu");
/** "A (expected)", "'A' was expected", "B found, A expected", "A yerine B" */
const BEHIND = new RegExp(`^["'”’»\\]]?(?:\\s?[([]\\s?(?:(${any(DUE, DUE_BESIDE)})|(${any(FOUND, FOUND_BESIDE, OWN)}))\\s?[)\\]]|\\s(?:is|was|ist|war|wäre|wurde)\\s(?:the\\s)?(expected|right|correct|erwartet|richtig)${whole}| (?:(expected|wanted|erwartet|attendue?|esperad[oa])`
  + `|(${any("found", "actual", "computed", "calculated", "received", "got", "downloaded", "erhalten", "gefunden", "berechnet", "obtenue?", "trouvée?", "reçue?", "obtenid[oa]", "encontrad[oa]", "recibid[oa]")}))`
  + `(?=[ \\t]*(?:[,;)]|\\.(?![\\p{L}\\p{N}])|\\n|$|(?:${any("and", "but", "vs", "und", "aber", "et", "mais", "y", "pero", "ve", "ama", "fakat")})\\s))|\\s(yerine)${whole}|\\s(?:(bekleniyor(?:du)?|olmalı(?:ydı)?|olması gerek\\p{L}{0,12})|(bulundu|geldi|alındı|alıyorum|çıktı|çıkıyor|hesaplandı))(?=[ \\t]*(?:[,;)?]|\\.(?![\\p{L}\\p{N}])|\\n|$|(?:${any("ve", "ama", "fakat", "ancak")})\\s|[0-9a-f]{8})))`, "iu"), LATER = new RegExp(`[0-9a-f]${BEHIND.source.slice(1)}`, "iu");
/** "B - mine", "A = website": what somebody says about the value at the beginning of a line */
const ABOUT = /^["'”’»)\]]{0,2}(?:[ \t]*(?:<?[-–—]{1,3}>?|←|[=:：#,|]|\/\/)|[ \t]+(?:is|ist|est|es|是)(?=[ \t])|是)?[ \t]*([^\s:：][^\n]{0,79}?)[ \t.]*(?=\n|$)/u;
/** The rest of a line behind a value: "B mine A website" */
const REAR = /^["'”’»)\]]{0,2}[ \t]+([^\n.,;]{1,40})(?=[\n.,;]|$)/u;
/** The same words in a line of their own below the value */
const BELOW = /^["'”’»)\]]{0,2}[ \t]*\n[ \t]*([^\s:：][^\n:：]{0,39}?)[ \t.,;]*(?=\n|$)/u;
/** The rest of such a line is about its own value, unless it leads to the next one: "The site says⏎A, I get⏎B" */
const REST = /^[ \t]*\S[^\n]*\n[ \t]*$/, LEADS = new RegExp(`(?:[:：,]|(?:^|[^\\p{L}])(?:${any(INSTEAD, "the", "de[nmrs]", "die", "das", "l[ae]s?", "el", "los", "i(?:.m)? (?:get(?:ting)?|got|have|see|find)", "is", "was", "are", "has", "have", "says?", "shows?", "gives?(?: me)?", "ist", "hat", "sagt", "zeigt", "steht", "bekomme", "erhalte", "habe", "est", "indique", "donne", "affiche", "j.obtiens", "je trouve", "es", "dice", "pone", "muestra", "da", "sale", "obtengo", "diyor", "yazıyor")})|是|为|显示|${INSTEAD_ASIAN})\\s*$`, "iu");
/** "⏎<- mine" is about the value above */
const ARROW = /([0-9a-f])[ \t]*\n[ \t]*(?=<-|←|\^)/gi;
/** What programs write at the beginning of every line of a log */
const STAMP = /^(?:[^\t\n]{1,80}\t[^\t\n]{1,80}\t)?[[(]?(?:\d{4}-\d\d-\d\d[T ])?\d\d:\d\d:\d\d(?:[.,]\d{1,9})?(?: ?(?:Z|UTC|[+-]\d\d:?\d\d))?[\])]?[ \t]/gm, COLOURS = /\u001b\[[\d;?]{0,32}[A-Za-z]|\[\d{1,3}(?:;\d{1,3}){0,8}m/g;
/** What sha256sum -c says about a file, in the languages of its messages */
const REFUSED = /[:：] ?(?:FAILED|FEHLSCHLAG|ÉCHEC|LA SUMA NO COINCIDE|BAŞARISIZ|失败)(?![\p{L}\p{N}])/u;
/** "invalid checksum", "invalid SHA-256". In the next line, "SHA-256: …" begins something new. */
const SUMS = (words) => `(?: (?:${words})|[\\t\\x20]{1,8}(?:sha-?\\d+|md5))`;
const FAILS = new RegExp(any("mis-?match", "(?:do(?:es)?|did|is|are)(?: not|n.t) (?:match|equal|meet|the same|identical)", "not (?:match|equal|found in|in poetry.lock|verify)", `(?:differs?|different (?:from|to|than)|wrong|incorrect|weicht)${whole}`, "!==?", "≠", "=\\/=",
  `(?:bad|invalid)${SUMS("checksum|hash|digest")}`, "(?:checksum|hash|digest|integrity|verification|validation|check|sha-?\\d+(?:sum)?|md5(?:sum)?) failed", "(?:checksum|hash|digest|sha-?\\d+(?:sum)?|md5(?:sum)?) (?:is )?(?:invalid|bad)",
  "(?:prüfsumme|prüfung|überprüfung) (?:ist )?(?:fehlgeschlagen|ungültig|falsch)", `ungültige[nrs]?${SUMS("prüfsumme|hash")}`, "stimm(?:t|en) nicht(?: überein)?", "nicht (?:gleich|identisch)", `falsche[nrs]?${SUMS("prüfsumme|hash")}`, "ne correspond(?:ent)?(?: pas)?", "pas (?:identiques?|les mêmes)", "incorrecte?s?", "différente? de", "échec de la vérification", "(?:empreinte|somme de contrôle) invalide", "no coinciden?", "no son iguales", "verificación fallida", "suma de verificación (?:inválida|no válida)",
  `(?:eşleş(?:miyor|medi)|uyuş(?:muyor|madı)|tut(?:muyor|madı))(?:lar|ler)?${whole}`, "uyuşmazlığı", "aynı değil",
  `(?:özet|sağlama|değer|doğrulama|hash|checksum|sha-?\\d+|md5)\\p{L}{0,8} (?:(?:toplamı|değeri) )?(?:hatalı|yanlış|geçersiz|başarısız)${whole}`, `(?:hatalı|yanlış|geçersiz)${SUMS("özet|sağlama|değer|hash|checksum")}`, "不匹配", "不一致", "不符", "不相同", "校验失败", "校验错误", "验证失败", "哈希错误", "فشل التحقق", "غير متطابق", "غير مطابق", "غير صحيح", "لا تتطابق", "لا تطابق"), "iu");
const BUT = new RegExp(`(?:^|[^\\p{L}])(?:but|aber|mais|pero|ama|fakat|ise|لكن)${whole}|但|却`, "iu");
/** "Hash mismatch: A" and "Bad checksum for tool.zip: A" don't say which value A is. */
const UNCLEAR = new RegExp(`(?:${FAILS.source})["'”’)\\]]?(?: (?:for|of|in)(?! (?:every|each|all) )(?: \\S{1,120}){1,3}?)?\\s{0,4}[:：]["'”’)]?[\\s"'“‘([]{0,4}$`, "iu");
/** "A != B", "A vs B", "A is not B" */
const AGAINST = "(?:vs\\.?|versus|(?:(?:is|are|and) )?not|isn.t|(?:is )?different (?:from|to|than)|differs from|!==?|≠|=\\/=|<>|ist nicht|n.est pas|no es)", BETWEEN = new RegExp(`^["'”’»)\\],\\s]*${AGAINST}["'“‘«([\\s]*$`, "iu"), VERSUS = new RegExp(`[0-9a-f]["'”’»)\\],]{0,3}\\s{0,4}${AGAINST}[\\s"'“‘«(]`, "iu");
/** "B ile A eşleşmiyor", "B and A don't match" */
const APART = new RegExp(`^["'”’»)\\]]{0,2}[ \\t]?(?:(?:ile|değeri|değeriyle|değerleri) )?(?:${FAILS.source})`, "iu");
/** Advice such as "If the checksum doesn't match, …" is no message. */
const ADVICE = new RegExp(`(?:^|[^\\p{L}])(?:if|when|whether|in case|should|must|unless|until|falls|wenn|sollte[nst]*|si|cuando|en caso de que|lorsque|quand|au cas où|eğer|إذا|في حال)${whole}|如果|若|如(?=校验|哈希|文件)|(?:不匹配|不一致|不符)(?:时|的话)|\\?|？`, "iu");
/** The line above some values which says that a check has failed: "Error: SHA256 mismatch", but not "A mismatch means …" */
const HEADING = new RegExp(`^(?:[\\w.+-]{1,24}:? )?(?:[^\\p{L}\\p{N}]|\\d{1,6} |(?:${any("error", "fatal", "warning", "failed", "checksums?", "hash(?:es|sum)?", "digests?", "integrity", "signature", "file", "download(?:ed)?", "the", "of", "sha-?\\d+(?:sum)?", "md5(?:sum)?", "sums?", "found", "computed", "calculated", "verification", "check", "validation",
    "fehler", "warnung", "prüfsummen?", "datei", "der", "die", "erreur", "somme", "de", "contrôle", "empreintes?", "l.empreinte", "la", "suma", "verificación", "hata", "uyarı", "dosya\\p{L}*", "değer\\p{L}*", "sağlama\\p{L}*", "özet\\p{L}*", "indirilen", "için", "doğrulama")})${whole}|错误|警告|校验[和值]?|哈希值?|文件|خطأ|تحذير|القيمة|البصمة)*`
  + `(?:(?:mis-?match(?:ed|es)?|(?:do(?:es)?|did)(?: not|n.t) match|failed|differ|stimm(?:t|en) nicht(?: überein)?|ne correspond(?:ent)? pas|incorrecte?s?|no coinciden?|eşleşm(?:iyor|edi)|uyuşm(?:uyor|adı|azlığı))${whole}|不匹配|不一致|不符|失败|غير متطابقة?|(?:wrong|incorrect|bad|invalid)\\s(?:checksum|hash|digest|sha-?\\d+|md5)${whole})`
  + `["'”’)]?(?:\\s*[:：.!…]*\\s*$|\\s*[:：.!]\\s(?!what|how|why)|\\s(?:checksums?|for|in|on|of|with|from|at|while|during|the|its|detected|occurred|found)${whole})`, "iu");
const NOTE = /^\W{0,4}(?:fix|bug|note|known|solve|resolve)/i, LINES = 8;
const SUM = /sum|hash|digest|sha|md5|blake|value|integrit|signature|wert|empreinte|valeur|valor|huella|değer|özet|校验|哈希|指纹|值|قيمة|بصمة/iu, NAME = /[^\s.]\.(?:[a-z][a-z0-9]{0,7}|7z)(?![a-z0-9])/i;
/** The name of a file right behind a value, and right before it */
const NAMED = /^[ \t]+\*?\S{1,200}\.(?:[a-z][a-z0-9]{0,7}|7z)(?![a-z0-9])/i, NAMES = /[^\s.]\.(?:[a-z][a-z0-9]{0,7}|7z)["'”’)]{0,2}\s*[:=|([]?\s*(?:(?:sha-?\d+|md5)\s?[:=]\s?)?$/i;
/** "but got A" */
const BUT_THEN = /(?:^|[^\p{L}])(?:but|aber|mais|pero|ama|fakat|لكن)(?:\s{1,4}se)?\s{1,4}$/iu;
/** "A or B", "A, B" */
const AND = /^["'”’»)\]\s]*(?:,|or|and|oder|und|ou|et|o|y|veya|ve|或|和|أو|و)["'“‘«([\s:：]*(?:sha-?\d+:)?["'“‘«([\s:：]*$/iu;

// ---- places ----
/** The cells of a table's row, and what parts them */
const PARTS = [/\s*\|\s*/, /\t/, /\s{2,}/, /[,;](?=\S)/];
const cellsOf = (line) => { const by = PARTS.findIndex((part) => part.test(line)); return { by, cells: by < 0 ? [] : line.trim().split(PARTS[by]) }; };
/** The last such word of a text. In "Expected downloaded file to have checksum: …", the first one says what the value is, but not in "expected none, got …". */
function last(text) {
  let found = null;
  for (const label of text.matchAll(LABEL)) if (!found || kindOf(found) !== "due" || !/beside/.test(kindOf(label)) || /[\n,;]/.test(text.slice(found.index + 1, label.index))) found = label;
  return found;
}
/** What a text says before a value: { role: "due", "found" or "", … } */
function saidBefore(lead) {
  const row = lead.slice(lead.lastIndexOf("\n") + 1), label = last(lead);
  // In "SHA256 (actual) = …", the word is the name of a file.
  if (!label || /^\s*[\w-]{2,16} ?\(.{1,512}\) ?= ?$/.test(row)) return { role: "" };
  // "The checksum was …", but not "It was rebuilt"
  const kind = kindOf(label), words = lead.slice(label.index + label[0].length), around = lead.slice(Math.max(0, label.index - 24)), beside = kind.includes("beside"), was = / was$/i.test(label[0]);
  if (kind === "unlike") return { role: "", unlike: !words.includes("\n") && only(PLAIN, words) };
  // "### got": the name of a program above its value. "(the old ones were wrong):": something said by the way
  if (beside && ((/^[^:：=({]*\n/.test(words) && /#\s*$/.test(lead.slice(0, label.index + 1))) || (/^[^(（]*[)）]/.test(words) && !/^[(（[]/.test(label[0])))) return { role: "", label: true };
  const plain = only(PLAIN, words);
  // "The old checksum was wrong" above a list says nothing about its first line. "Wrong checksum" and "This one is wrong:" do.
  if (words.includes("\n") && BAD.test(label[0])) {
    const line = lead.slice(lead.lastIndexOf("\n", label.index) + 1, label.index + label[0].length + words.indexOf("\n")), more = !only(PLAIN, line.replace(LABEL, " ")), verb = VERB.test(line);
    if ((more && verb) || ((more || verb) && !/[:：]\s*$/.test(line))) return { role: "", label: true };
  }
  // "Expected checksum for tool.zip: …", but not "If you got an older one, the value is …"
  const joined = kind.includes("instead") ? /^[\s"'“‘«([]*(?:(?:the|de[nmrs]|die|das|l[ea]s?|el|los|del|du)\s)?(?:(?:sha-?\d+|md5)[: ])?["'“‘«([]*$/i.test(words) : beside || was ? plain : words.length < 80 && !/[,;!?。，；！？]|\.\s/.test(words) && (!NAME.test(words) || SUM.test(around));
  const but = /^.?but\s/i.test(label[0]) || BUT_THEN.test(lead.slice(Math.max(0, label.index - 24), label.index + 1));
  return { role: joined ? kind.split(" ")[0] : "", label: true, strong: !beside, close: joined && plain, firm: joined && plain && (kind.includes("own") || (!beside && !was)), own: joined && kind.includes("own"), instead: kind.includes("instead"), but };
}
/** Whether a failed check is named shortly before a value, in the same sentence. A long remark in brackets is something said by the way. */
const failed = (lead) => { const sentence = lead.split(/[.。?]\s|？/).at(-1).replace(/[(（](?:[^()（）\s]+\s+){5,}[^()（）\s]*[)）]/g, " "); return FAILS.test(sentence) && !ADVICE.test(sentence); };
/** What a line of a list calls its value: "Windows: …", "SHA256 (tool.zip) = …" */
const titleOf = (lead) => lead.slice(lead.lastIndexOf("\n") + 1).replace(/(?:sha-?\d+(?:[-/]\d+)?|md5)(?:sum)?|blake\w*/gi, " ").replace(/[^\p{L}\p{N}.]+/gu, " ").trim();
/** What stands beside a value in its own line, or above it if that is only the name of an algorithm */
const besideOf = (lead) => { const lines = lead.split("\n").filter((line, i, { length }) => i === length - 1 || line.trim()); return /\p{L}/u.test(lines.at(-1).replace(/(?:sha-?\d+(?:[-/]\d+)?|md5)(?:sum)?|blake\w*/gi, "")) ? lines.at(-1) : lines.slice(-2).join("\n"); };
/** Whether a value stands directly below a heading, at most with the name of its file between them */
function follows(gap) {
  const lines = gap.slice(0, 600).split("\n").slice(1).filter((line) => line.trim());
  return gap.length < 600 && !ADVICE.test(gap) && (lines.length < 2 || (lines.length === 2 && (NAME.test(lines[0]) || !/\S\s+\S/.test(lines[0]))));
}
/** Nothing but "actual: " or "expected checksum: " between two values, apart from what programs write at the beginning of every line, remarks in brackets and the name MacPorts repeats */
function bare(gap) {
  const text = gap.replace(/\([^()\n]{1,24}\)|\n==> \S{1,32}:|\n[\w.-]{1,16} (?=err|warn|fatal)/gi, "\n").replace(/(distfile checksum: )\S{1,200}/i, "$1"), label = LABELLED.exec(text);
  return Boolean(label) && only(FILLS, text.slice(0, label.index)) && only(FILLS, text.slice(label.index + label[0].length));
}
/** The values of a text. A mail program can cut one in pieces. */
const LENGTHS = [32, 40, 56, 64, 96, 128];
function valuesOf(text) {
  const found = valuesIn(text), values = [], whole = new Set(found.filter((value) => value.whole).map(({ hex }) => hex.length));
  for (let i = 0; i < found.length; i++) {
    const rest = /^(?:[ \t]*\n[ \t]*[0-9a-f]+(?!\.?[0-9a-z]))*/i.exec(text.slice(found[i].end, found[i].end + 400))[0];
    let value = found[i].whole ? found[i] : null, { hex, end } = found[i];
    for (const piece of rest.matchAll(/[0-9a-f]+/gi)) {
      hex += piece[0].toLowerCase();
      if (!LENGTHS.includes(hex.length)) continue;
      // Two times 32 digits can be two values, unless another one is as long as both together. 8 more digits are none, but can be a CRC-32.
      if (value && (LENGTHS.includes(piece[0].length) ? !whole.has(hex.length) : hex.length === 40)) continue;
      end += piece.index + piece[0].length;
      value = { hex, at: found[i].at, end };
      break;
    }
    if (value) values.push(value);
    while (found[i + 1]?.at < end) i++;
  }
  return values;
}
/** The rows of tables with columns such as "Expected" and "Actual", and the lines below a heading such as "SHA256 mismatch" */
function placesOf(text, fails) {
  const columns = [], blocks = [];
  for (let at = 0, head = null, left = 0; at <= text.length; ) {
    const stop = text.indexOf("\n", at), to = stop < 0 ? text.length : stop, line = text.slice(at, to);
    if (line.length < 2000 && line.trim()) {
      const holds = /[0-9a-f]{32}/i.test(line);
      if (!holds && LABELLED.test(line)) {
        const { by, cells } = cellsOf(line), kinds = cells.map((cell) => { const label = cell.length < 32 && last(cell), kind = label ? kindOf(label) : ""; return kind.includes("beside") && !only(PLAIN, cell.replace(label[0], " ")) ? "" : kind; });
        // Whoever selects a table by hand can lose the beginning of its first line.
        if (kinds.some((kind) => kind.startsWith("found")) && (kinds.some((kind) => kind.startsWith("due")) || kinds.includes("found"))) head = { by, roles: kinds.map((kind) => kind.split(" ")[0]), cut: !text.slice(0, at).trim() };
      } else if (head && holds) {
        const { by, cells } = cellsOf(line), lost = cells.length - head.roles.length;
        if (by === head.by && (!lost || (head.cut && lost > 0))) {
          const row = cells.flatMap((cell, i) => valuesIn(cell).map(({ hex }) => ({ at, to, hex, role: head.roles[i - lost] || "" })));
          // "| SHA-256 | Calculated |": beside a value that somebody has worked out stands the one it should be.
          if (!head.roles.includes("due")) for (const own of row) if (!own.role && row.some((other) => other.role === "found" && same(own, other))) own.role = "due";
          if (row.some(({ role }) => role === "due")) for (const own of row) columns.push(own);
        }
      }
      if (left && !--left) blocks.at(-1).to = to;
      const words = holds ? line.slice(0, line.search(/[0-9a-f]{32}/i)) : line;
      const heading = fails && !ADVICE.test(words) && !NOTE.test(words) && HEADING.exec(words);
      if (heading) {
        if (left) blocks.at(-1).to = at;
        blocks.push({ at: at + words.length, to: text.length, only: heading[0].length === words.length, values: [] });
        left = LINES;
      }
    }
    at = to + 1;
  }
  return { columns, blocks };
}
const same = (a, b) => a.hex.length === b.hex.length && a.hex !== b.hex;
/** Words that name a failure only beside two values: "Chunk hash invalid. Manifest: A Chunk: B", "error: the file is B, the bundle says A" */
const BROKEN = new RegExp(`${any(`(?:differs?|differed|different|invalid|not valid|corrupt(?:ed)?|failed|failure|abweich\\p{L}*|ungültig|fehlgeschlagen|différente?s?|invalides?|échoué|distint[oa]s?|inválid[oa]s?|falló|farklı|geçersiz|başarısız|bozuk)${whole}`, "不同", "无效", "损坏", "مختلفة?", "غير صالح")}|(?:^|[^\\p{L}\\p{N}-])(?:error|fatal|fehler|erreur|hata|错误|خطأ)[^\\p{L}\\n]{0,3}[:：]`, "iu");

// ---- names of files ----
/** The lines of a list: "SHA256 (tool.zip) = A", "A  tool.zip" or "A 1234 tool.zip", '"tool.zip": "A"', "tool.zip: A" or "tool.zip | 14.2 MB | A" */
const VALUE = "[0-9a-f]{32,128}", ROWS = [
  `[\\w-]{2,16} ?\\((.{1,1024})\\) ?= ?${VALUE}`,
  `\\\\?${VALUE}(?:[ \\t|]{1,20}\\d{1,15}(?=[ \\t|]))?[ \\t|]{1,20}\\*?([^\\s|*][^|]{0,1023})`,
  `"([^"]{1,1024})"\\s{0,8}:\\s{0,8}"(?:[\\w-]{2,12}[:-])?${VALUE}",?`,
  `([^\\s|][^|]{0,1023}?)[ \\t]{0,20}(?:[:=|,;][ \\t|]{0,20}|[ \\t]{1,20})(?:\\d[\\d.,]{0,15} ?(?:bytes|[kmgt]?i?b)?[ \\t|,;]{1,20})?(?:(?:sha-?\\d+|md5)(?:sum)?[:= ]{1,3})?${VALUE}`,
].map((row) => new RegExp(`^${row}$`, "i"));
const ENDING = /[^\s./\\]\.([a-z][a-z0-9]{0,7}|7z)["'`*_)]{0,3}$/i, WORDS = new RegExp(`(?:${FAILS.source})|(?:${BROKEN.source})`, "giu"), wordsIn = (name) => name.search(WORDS) >= 0;
/** The name in such a line: { name, plain: whether sha256sum and others write it like that, odd: whether it has words of a message, sure: whether it is a name all the same }. null: it is no line of a list, or these words can be about its value. */
function nameIn(line) {
  const row = line.trim().replace(/^\|\s{0,8}|\s{0,8}\|$/g, "").replace(/^(?:[-+*•<>]|\d{1,6}[.)])[ \t]{1,8}/, ""), kind = line.length < 2000 ? ROWS.findIndex((form) => form.test(row)) : -1;
  if (kind < 0) return null;
  const name = ROWS[kind].exec(row)[1], blank = /\s/.test(name), odd = wordsIn(name), label = LABELLED.exec(name), [, end = ""] = ENDING.exec(name) || [], one = kind === 1 && /^\\?[0-9a-f]+ [^\s*|]/i.test(row), plain = !kind || (kind === 1 && !one);
  if (!odd && !label) return { name, plain };
  // "expected.sha256: A" is a field, and "A is wrong, see tool.zip" a sentence.
  const said = label && !(blank && (BAD.test(label[0]) || kindOf(label) === "unlike")), file = Boolean(end) && !wordsIn(end) && !LABELLED.test(end) && (kind < 2 || !(said || SUM.test(end)));
  if (file ? blank && (/\s{2}|\t/.test(name) || (label && one)) : blank || !(plain || (kind < 2 && /[^/\\][/\\][^/\\]/.test(name)))) return null;
  return { name, plain, odd: true, sure: !blank && (file || !kind) };
}
/**
 * "A  tests/hash-mismatch.txt": what stands in the name of a file says nothing about a check. So a name in a list loses its words
 * here. "A  mismatch with tool.zip" can also be a remark. Such a name has to stand among those of other files, in a text that is
 * nothing but a list.
 */
function withoutNames(text) {
  const lines = text.split("\n"), rows = [], ids = new Map(), tails = new Map(), tail = (name) => name.split(/[\s/\\]/).pop().toLowerCase();
  let list = true;
  for (const [i, line] of lines.entries()) {
    if (!/[0-9a-f]{32}/i.test(line)) continue;
    const row = nameIn(line);
    if (!row) list = false;
    else if (rows.push({ i, ...row })) tails.set(tail(row.name), (tails.get(tail(row.name)) || 0) + 1);
  }
  const unsure = rows.filter(({ name, odd, sure }) => odd && !sure && wordsIn(name));
  list &&= rows.length > (unsure.some(({ name }) => FAILS.test(name) && !(isFile(name) && rows.every(({ plain }) => plain))) ? 2 : 1) && unsure.every(({ name }) => !/\s/.test(name) || (isFile(name) && tails.get(tail(name)) === 1));
  for (const { i, name, odd, sure } of rows) {
    if (sure) lines[i] = lines[i].replace(name, `n${ids.get(name) ?? ids.set(name, ids.size + 1).size}.x`);
    else if (odd && list) lines[i] = lines[i].replace(name, name.replace(WORDS, "x").replace(/\$/g, "$$$$"));
  }
  return lines.join("\n");
}

// ---- logs ----
/** What programs write beside a file that has failed: "BAD  tool.zip  A", "tool.zip: A (not ok)", "✗ tool.zip A" */
const MARKS = new RegExp(`mis-?match(?:ed|es|ing)?|${WORDS.source}|${any(`(?:^|[^\\p{L}\\p{N}])(?:bad|broken|damaged|tampered|unverified|unmatched|not (?:ok|okay|valid|verified)|no match|nok|fails?|err(?:or)?|falsch|fehler(?:haft)?|beschädigt|defekt|fehlschlag|nicht ok|erreur|erronée?s?|échec|mauvaise?|corrompue?|endommagée?|non conforme|erróne[oa]s?|fallo|corrupt[oa]s?|dañad[oa]s?|no válid[oa]s?|hata(?:lı)?|yanlış|hasarlı|uyumsuz|doğru değil|خاطئة?|خطأ|فشل|تالفة?)${whole}`, "错误", "失败", "不对", "不正确", "不通过", "未通过")}|[✗✘✖❌⛔⨯☒]`, "giu"), SHOUTED = /(?:^|[^\p{L}\p{N}])(?:KO|NG)(?![\p{L}\p{N}])/gu;
/** Other words of such a line */
const SIDE = new RegExp(`${PLAIN.source}|^(?:${any("name", "status", "state", "results?", "check(?:ed)?", "for", "size", "bytes?", "[kmgt]i?b", "ergebnis", "prüfung", "für", "état", "résultat", "contrôle", "pour", "estado", "resultado", "para", "durum\\p{L}*", "sonuç\\p{L}*", "kontrol\\p{L}*", "için", "الحالة", "النتيجة")}|状态|结果|检查)$`, "iu");
const marked = (text) => text.search(MARKS) >= 0 || text.search(SHOUTED) >= 0, unmarked = (text) => text.replace(MARKS, " ").replace(SHOUTED, " ");
/** The words of a text that say something else */
const besides = (text) => (unmarked(text).replace(/(?:sha-?\d+(?:[-/]\d+)?|md5)(?:sum)?|blake\w*|[1-9][\d.,:/-]*/gi, " ").match(/[\p{L}\p{N}]+/gu) || []).filter((word) => !SIDE.test(word)).map((word) => word.toLowerCase());
/** How many there are. usual: words that also stand beside files that have not failed, for example the name of a server. They don't count, and neither does "got" */
const others = (text, usual) => besides(text).filter((word) => !usual || !(usual.has(word) || (last(word)?.[0] === word && kindOf(last(word)).startsWith("found")))).length;
/** What parts the remarks of a line. The value itself doesn't: "did not match 'A' for type SHA-256" */
const BREAKS = /[|\t;,#()[\]{}–—]|\s-{1,2}>?\s|\s{2,}|[:：](?=\s)|[.!?。]\s/, LEAD = /(?:[\s:=："'“‘«([>-]{1,8}(?:sha-?\d{1,3}|md5)(?:sum)?)?[\s:=："'“‘«([>-]{1,8}$/i, HERE = "\u0001", HIDDEN = "\u0002", ERROR = new RegExp(`^\\s*(?:${any("error", "err", "fatal", "fehler", "erreur", "hata")}|错误|خطأ)\\s*$`, "iu");
/** Whether some words are nothing but such a mark */
const isMark = (words) => marked(words) && !others(words);
/** The words of a name, and those that are not the name of a file themselves: "mismatch" in "mismatch lib.zip", but nothing in "tests/mismatch.txt" */
const partsOf = (name) => name.split(/[\s[\](){}<>:;,|"'=]+/).filter(Boolean), wordsOf = (name) => partsOf(name).filter((word) => !isFile(word) && !/[^/\\][/\\][^/\\]/.test(word));
/**
 * "MISMATCH lib.zip" can be the name of a file, or say something about lib.zip. So its value counts for no file with another
 * name. "path": in "MISMATCH build/lib.zip", it can also be a part of the folder. "": there is no such doubt.
 */
export function inDoubt(name = "") {
  const words = wordsOf(name), text = words.join(" ");
  // "If it doesn't match, download it again" is no name. In "lib  KO - downloaded again", the mark stands alone.
  if (!marked(text) || (words.length === partsOf(name).length && others(text) > 1 && !name.split(BREAKS).some(isMark))) return "";
  const at = Math.max(name.lastIndexOf("/"), name.lastIndexOf("\\"));
  return at >= 0 && marked(wordsOf(name.slice(0, at).replace(/[/\\]/g, " ")).join(" ")) ? "path" : "name";
}
/** The files that a name with such a word can be about: "my lib.zip" and "lib.zip" in "hash mismatch with my lib.zip", "lib" in "lib (KO)" */
function aboutOf(name) {
  const found = new Set(partsOf(name).filter(isFile));
  for (const part of name.split(MARKS).flatMap((part) => part.split(SHOUTED))) {
    const words = part.trim().split(" ");
    for (let i = 0; i < Math.min(words.length, 6); i++) found.add(words.slice(i).join(" ")), found.add(words.slice(0, words.length - i).join(" "));
  }
  return [...found].map((name) => name.toLowerCase());
}
/** The remarks of a line. In "ERROR: The checksum of tool.zip does not meet A.", the first word says nothing about the value. */
function remarksOf(words) {
  const all = words.split(BREAKS);
  return ERROR.test(all[0]) && others(all.find((part) => part.includes(HERE))) ? all.slice(1) : all;
}
/** The words in front of a name that can belong to it: "my tool.zip", "build/tool.zip", "C:\files\tool.zip", "Music/Bad Company/song.mp3" */
function frontOf(text) {
  const part = text.split(/[\t|,;()[\]<>\u0001]|:(?![\\/])/).pop(), words = /[\\/]$/.test(part) ? part.split(/\s/) : [""];
  // A folder begins with the first word that has a slash, but not with "2/3" or "checksum/hash".
  const i = words.findIndex((word) => /[\\/]/.test(word) && /\p{L}/u.test(word) && !SUM.test(word)), folder = words.slice(i < 0 ? -1 : i).join(" ");
  return part.slice(0, part.length - folder.length).split(MARKS).pop().split(SHOUTED).pop() + folder;
}
/** What the lines of a log say: { line, hex, own: the name of the file, title: the same with the words in front of it, words: all others, front and behind: what stands before the value and after it }. A line without a value, or with several, has no hex. entries: what the text says about files */
function linesOf(text, entries) {
  const names = new Map();
  for (const { hex, name, caption } of entries) names.set(hex, (names.get(hex) || new Set()).add(name || caption || ""));
  for (const [hex, all] of names) names.set(hex, { all: [...all], next: 0 });
  return text.split("\n").map((line) => {
    const [value, more] = line.length < 2000 ? valuesIn(line).filter(({ whole }) => whole) : [], known = value && names.get(value.hex);
    if (!value || more) return { line, words: "" };
    // Thousands of empty files have the same value. Their names stand in the order of the lines.
    const from = known?.all.length > 32 ? Math.max(0, known.next - 8) : 0;
    let own = "";
    for (let i = from; i < Math.min(known?.all.length || 0, from + 32); i++) if (known.all[i].length > own.length && line.includes(known.all[i])) (own = known.all[i]), (known.next = i + 1);
    const front = line.slice(0, value.at), behind = line.slice(value.end), text = `${front}${HERE}${behind}`, parts = own ? text.split(own) : [text], fronts = parts.slice(0, -1).map(frontOf);
    return { line, hex: value.hex, own, title: own && `${fronts[0]}${own}`.trim().toLowerCase(), words: parts.map((part, i) => part.slice(0, part.length - (fronts[i] || "").length)).join(" "), front, behind };
  });
}
/** Whether a line says itself that its value is the one the file should have: "expected A", "official SHA-256 of tool.zip: A", "A (website)". In "official tool.zip  A" and "A, from the website", the words can be about the file. */
function isDue({ front, behind, own }) {
  const said = BEHIND.exec(behind);
  if (said) return !(said[2] || said[5] || said[8]);
  if (AWAY.test(behind) || UNEQUAL.test(front)) return true;
  // "Check failed. Expected" is no name, and in "official SHA-256 of tool.zip" only the last word is one.
  const more = LABELLED.test(own) || TOWARDS.test(own), name = more ? own.slice(own.lastIndexOf(" ") + 1) : own, named = own && !(more && only(PLAIN, name));
  const near = (own && !more ? front.split(own).join(HIDDEN.repeat(own.length)) : front).replace(LEAD, ""), pieces = near.split(BREAKS), i = pieces.findLastIndex((words) => !only(PLAIN, words)), piece = pieces.at(-1), label = last(piece);
  if (TOWARDS.test(piece)) return true;
  // "Expected: the checksum A"
  if (i < pieces.length - 1) return i >= 0 && strongly(pieces[i]);
  const { role, strong } = saidBefore(piece), at = near.length - piece.length + (label?.index || 0), to = named && front.includes(own) ? front.lastIndexOf(own) + own.length - name.length : -1;
  return role === "due" && (strong || to < at || SUM.test(front.slice(at, to)));
}
/** Whether some words are nothing but a heading for the right values: "Expected", "Expected checksums" */
function strongly(words) {
  const label = last(words);
  return Boolean(label) && kindOf(label) === "due" && (SUM.test(words) || only(PLAIN, words.replace(label[0], " ")));
}
/**
 * The lines of a log that say nothing but that their file has failed. Nobody can tell whether such a value is the right one or
 * that of the file. entries: what the text says about files. sure: a Set for the values that the text itself calls right, but
 * not for "MISMATCH lib.zip  A (official)". null: there are none of these lines, or it is no log.
 */
function failuresIn(text, entries, sure) {
  if (!entries.length || !marked(text)) return null;
  const lines = linesOf(text, entries), valued = lines.filter(({ hex }) => hex), usual = new Set(valued.flatMap(({ words }) => (marked(words) ? [] : besides(words))));
  // In a log with a line for every file, one more word beside the mark changes nothing: "KO mirror  A  lib.zip".
  const most = valued.length > 2 ? 1 : 0, says = ({ own, words }) => marked(words) && (others(words, usual) <= (own ? most : 1) || remarksOf(words).some(isMark));
  let due = false, known = false;
  const failed = new Set(lines.filter((line) => {
    if (!line.hex) {
      // "Expected checksums:" is about the lines below, up to the next heading.
      if (/\p{L}/u.test(line.line)) due = line.line.length < 400 && [line.line, ...cellsOf(line.line).cells].some(strongly);
      return false;
    }
    const labelled = due || isDue(line);
    known ||= labelled;
    if (labelled && !BEHIND.exec(line.behind)?.[1]) sure.add(line.hex);
    return !labelled && says(line);
  })), rest = lines.filter((line) => !failed.has(line)), vague = new Set(rest.filter(({ own }) => own && inDoubt(own) === "name"));
  // If the text says which value is the right one, a name such as "Hash mismatch for tool.zip" is part of a message.
  if (!failed.size && (!vague.size || known)) return null;
  // "A  lib.zip MISMATCH" is about lib.zip if "B  lib.zip" stands there as well.
  const about = new Map();
  for (const line of vague) for (const name of aboutOf(line.own)) about.get(name)?.push(line) ?? about.set(name, [line]);
  for (const line of rest) if (line.title && !vague.has(line) && about.has(line.title)) {
    for (const { hex } of about.get(line.title)) failed.add({ hex, title: line.title });
    about.delete(line.title);
  }
  const all = (set, key) => new Set([...set].map((line) => line[key])), open = all(failed, "hex"), titles = all(failed, "title"), sizes = new Set([...open].map(({ length }) => length)), count = open.size;
  // Two values for the same file belong together, and so do "Checksum mismatch: A" and "B" in the next line.
  for (const { hex, title, words } of rest) if (hex && sizes.has(hex.length) && (title ? titles.has(title) : !others(words) || LABELLED.test(words))) open.add(hex);
  // Among lines that only name their files, it doesn't matter whether this is a name or a message.
  const tidy = rest.every((line) => vague.has(line) || (line.title ? !LABELLED.test(line.words) : !/[0-9a-f]{32}/i.test(line.line)));
  if (!open.size && !tidy) return null;
  // rest: the text without what these lines say
  return {
    open, joined: open.size > count, long: new Set(entries.map(({ hex, name, caption }) => name || caption || hex)).size > 2,
    rest: lines.map((line, i) => (failed.has(line) || (tidy && vague.has(line)) ? `${line.hex}  ${i}.x` : line.line)).join("\n"), vague: tidy ? all(vague, "hex") : [],
  };
}
/** Whether a failed check is named between some values, or in the next lines above and below them */
function refusedNear(text, from, to, lines) {
  const next = (part) => part.split("\n").filter((line) => /\p{L}/u.test(line)).slice(0, lines), above = text.slice(Math.max(0, from - 1000), from).split("\n"), below = text.slice(to, to + 1000), end = `${below}\n`.indexOf("\n");
  return [...next(above.slice(0, -1).reverse().join("\n")), above.at(-1) + text.slice(from, Math.min(to, from + 2000)) + below.slice(0, end), ...next(below.slice(end))].join("\n").split(/[.。?!！]\s|？|\n/).some((part) => (FAILS.test(part) || BROKEN.test(part) || REFUSED.test(part)) && !ADVICE.test(part));
}
/** Two lines of a list with a comment between them, such as "# not the same as in 1.1". Only names of files, systems, versions, editions and languages show that it is a list. */
const ENTRY = /(?:^|\s)v?\d{1,4}(?:\.\d{1,5}){1,3}(?=\s|$)|\.(?:[a-z][a-z0-9]{0,7}|7z)(?![a-z0-9])|(?:^|[^\p{L}])(?:windows|mac ?os|os x|linux|android|ios|x86|x64|amd64|arm\d{0,2}|aarch64|intel|apple|\d\d.?bit|build \d+|beta|stable|nightly|installer|portable|setup|standalone|kurulum|taşınabilir|english|german|french|spanish|turkish|chinese|arabic|deutsch|englisch|français|anglais|allemand|español|inglés|alemán|türkçe|ingilizce|almanca)(?![\p{L}\p{N}])|中文|英文|عربي|إنجليزي/iu;
function apart(a, b, lead) {
  const lines = lead.split("\n");
  return lines.length > 2 && a.title !== b.title && ENTRY.test(a.title) && ENTRY.test(b.title) && !FAILS.test(`${lines[0]}\n${lines.at(-1)}`);
}
/** Whether the rest of a line leads to the value in the next one: "expected⏎A, got⏎B", "The hash is⏎B. Expected⏎A" */
function leads(rest, before) {
  const label = before.told && last(rest);
  return /^[^\p{L}\p{N}]*[.;!?。；！？]/u.test(rest) || LEADS.test(rest) || BUT.test(rest) || BETWEEN.test(rest) || FAILS.test(rest) || Boolean(label && kindOf(label).split(" ")[0] !== before.role);
}
/** What a few words say about a value, if they say nothing else: { role, own } or null */
function aboutValue(words) {
  if (!words || /[0-9a-f]{32}/i.test(words)) return null;
  const kinds = [...words.matchAll(LABEL)].map(kindOf), role = kinds[0]?.split(" ")[0];
  if (!/^(?:due|found)$/.test(role) || kinds.some((kind) => kind.includes("instead") || kind.split(" ")[0] !== role) || !only(PLAIN, words.replace(LABEL, " "))) return null;
  return { role, own: kinds.some((kind) => kind.includes("own")) };
}
/** Such words behind the values: { role, own, length } for each value. "A  server" can be the name of a file, so they need an opposite: "B  mine", "A  website". With three values, it is a list. */
function saidBehind(text, values) {
  // "A⏎expected⏎B⏎actual": below every value, but not above the first one
  const below = values.length > 1 && values.length < 9 && !saidBefore(text.slice(Math.max(0, values[0].at - 240), values[0].at)).close && values.map((value) => {
    const [all, words] = BELOW.exec(text.slice(value.end, value.end + 80)) || [], about = aboutValue(words);
    return about && { ...about, length: all.length };
  });
  if (below && below.every(Boolean) && new Set(below.map(({ role }) => role)).size > 1) return below;
  const said = values.map((value) => {
    const near = value.first && text.slice(value.end, value.end + 100), [all, words] = (near && ABOUT.exec(near)) || [], about = words && (!LEADS.test(words) || /^what\s/i.test(words)) ? aboutValue(words) : null;
    return about && { ...about, length: all.length, listed: /^(?: [ *]|\t)/.test(near) };
  });
  for (const size of LENGTHS) {
    const all = said.filter((one, i) => one && values[i].hex.length === size), list = all.every(({ listed }) => listed) && new Set(values.filter(({ hex }) => hex.length === size).map(({ hex }) => hex)).size > 2, both = !list && new Set(all.map(({ role }) => role)).size > 1;
    for (const one of all) if (!both && !(one.own && !one.listed)) said[said.indexOf(one)] = null;
  }
  return said;
}

/**
 * If a text says that a file isn't what it should be: { due, found, open }, three Sets of digits in small letters. due: the
 * values the file should have had. open: nobody can tell what they are. log: it has a line for each of its files, and due are
 * the values of all others. null: it is no such text, as nearly always.
 * entries: what the text says about files, if somebody has read it as a list before. sure: see failuresIn()
 */
export function refusal(raw, entries = [], sure = new Set()) {
  // Colours of a terminal stand right before a word, and "İndirilen" isn't found by "indirilen".
  const text = raw.replace(COLOURS, "").replace(/İ/g, "i");
  if (![FAILS, LABELLED, VERSUS, LATER, REFUSED, BROKEN].some((words) => words.test(text)) && !marked(text)) return null;
  const clean = text.replace(/\r\n?/g, "\n").replace(/^(?:[ \t]*>)+ ?/gm, "").replace(STAMP, "").replace(ARROW, "$1 "), log = failuresIn(clean, entries, sure);
  if (!log) return messageIn(clean);
  // In a longer log, every line is about its own file.
  const told = messageIn(log.long && !log.joined ? log.rest : clean);
  if (told && log.joined) return told;
  const { due, found, open } = told || { due: new Set(valuesOf(log.rest).map(({ hex }) => hex)), found: new Set(), open: new Set() };
  for (const hex of [...log.open, ...(told ? log.vague : [])]) due.delete(hex), open.add(hex);
  return { due, found, open, log: true };
}
/** The same for a text without colours, time stamps and such */
function messageIn(text) {
  const clean = withoutNames(text), values = valuesOf(clean), fails = FAILS.test(clean);
  if (!values.length) return null;
  const { columns, blocks } = placesOf(clean, fails), due = new Set(), found = new Set(), firm = new Set(), own = new Set(), more = new Set(), loose = [], sizes = new Map(), latest = new Map();
  for (const { hex } of values) sizes.set(hex.length, (sizes.get(hex.length) || new Set()).add(hex));
  for (const value of values) value.first = /(?:^|\n)[ \t]*$/.test(clean.slice(Math.max(0, value.at - 80), value.at));
  const tails = saidBehind(clean, values);
  let sure = false, before = null, column = 0, block = 0, end = 0;
  for (const [i, value] of values.entries()) {
    const near = clean.slice(Math.max(end, value.at - 240), value.at), after = clean.slice(value.end, value.end + 256), rest = near.slice(0, near.indexOf("\n") + 1);
    // Behind a value at the beginning of a line stands the name of its file, or something about it.
    const cut = before?.first && (/^(?: [ *]|\t)[^\n]*[^\s:：]\s*\n/.test(near) || (value.first && REST.test(near))) && !leads(rest, before), lead = cut ? near.slice(rest.length - 1) : near, said = saidBefore(lead), plain = only(PLAIN, lead), named = NAMED.exec(after);
    // "expected A actual⏎B": the word in front of a value counts more than the one behind it, unless that stands in brackets.
    // "B⏎found, A⏎expected." is a line that has become too long.
    const sided = BEHIND.exec(after.slice(0, 48).replace(/^(["'”’»)\]]{0,2})\n(?=\p{L}{1,20}[,;.)])/u, "$1 ")), behind = sided && (sided[1] || sided[2] || !said.close || said.role === (sided[5] || sided[8] ? "found" : "due")) ? sided : null, tail = !behind && (!said.close || said.role === tails[i]?.role) && tails[i];
    value.named = named?.[0].trim() || "";
    while (columns[column]?.to < value.at) column++;
    while (blocks[block]?.to < value.at) block++;
    const cell = columns.slice(column, column + 8).find(({ at, to, hex }) => at <= value.at && to >= value.end && hex === value.hex), below = blocks[block]?.at <= value.at;
    // "SHA1: …" below "SHA256: …" is another value of the same file, and "expected A or B" are two. In "A found, B", the word is only about A.
    value.behind = Boolean(behind || tail);
    value.role = cell ? cell.role : behind ? (behind[2] || behind[5] || behind[8] ? "found" : "due") : tail ? tail.role : said.role || (before && !before.behind && !said.label && (AND.test(lead) || (plain && before.hex.length !== value.hex.length)) ? before.role : "");
    value.told = Boolean(said.role) && !cell && !behind && !tail;
    // "A expected B actual": the words are behind the values if there is none in front of the first one.
    const turned = !behind && !cell && !tail && said.close && before && same(before, value) && !before.role && !/[\n:：=]/.test(lead), other = turned && (said.role === "due" ? "found" : "due");
    if (other && (sided || aboutValue(REAR.exec(after)?.[1])?.role === other)) (before.role = said.role), (value.role = other), (value.told = false), (sure = true), (before.role === "due" ? due : found).add(before.hex);
    // "It should be A instead of B", "B yerine A olmalı": only one of the two is the right one.
    if (before && same(before, value) && before.role === "due" && value.role === "due") {
      if (value.told && said.instead) value.role = "found";
      else if (before.instead) (before.role = "found"), due.delete(before.hex), found.add(before.hex);
    }
    value.instead = Boolean(behind?.[6]);
    // "The hash is⏎B, expected⏎A" can mean both.
    if (cut && !value.role && !before.role && same(before, value) && !/^(?: [ *]|\t)/.test(rest) && /^(?:due|found)$/.test(kindOf(last(rest) || []))) sure = true;
    value.unlike = said.unlike && !before;
    value.fails = failed(lead);
    value.title = value.named || titleOf(lead);
    value.above = value.title ? "" : besideOf(lead).trim();
    value.heads = HEADS.test(lead);
    if (value.role) (value.role === "due" ? due : found).add(value.hex);
    if (!cell && (behind || tail || (said.firm && !named))) firm.add(value.hex);
    if (!cell && !behind && (tail ? tail.own : said.own)) own.add(value.hex);
    // "Expected: A, B. Computed: C": B is another value the file could have had.
    value.also = Boolean(before) && !value.role && !said.label && !before.named && only(ALSO, lead);
    if (value.also && (before.role === "due" || more.has(before.hex))) more.add(value.hex);
    if (value.role === "found") for (let j = i - 1; j >= 0 && !values[j].role && more.has(values[j].hex); j--) due.add(values[j].hex);
    // "… but got A", "A was expected"
    if ((value.role === "found" && (value.fails || below || (before?.fails && !before.role) || (!behind && said.but))) || (!value.role && value.fails && UNCLEAR.test(lead)) || (behind?.[3] && /was/i.test(behind[0]))) sure = true;
    if (before && same(before, value) && before.role !== value.role) {
      // "The file has B instead of A", "B, but A was expected"
      const linked = !/\.\s/.test(lead) && (!lead.includes("\n") || (LEADS.test(lead) && !/[:：,]\s*$/.test(lead)));
      if (value.role === "due" && !before.role && (before.fails || value.fails || linked || BUT.test(lead) || /^["'”’»)\]]*\s*[,;(–-]/.test(lead))) sure = true;
      // "The correct checksum is A, not B"
      if (before.role === "due" && !value.role && BETWEEN.test(lead)) (sure = true), (value.role = "found"), found.add(value.hex);
      if (before.role === "due" && !value.role && (value.fails || BUT.test(lead) || (before.fails && lead.length <= 32 && plain && !AND.test(lead) && !named))) sure = true;
      if (before.role === "found" && !value.role && (value.fails || BUT.test(lead) || BETWEEN.test(lead))) (sure = true), due.add(value.hex);
    }
    // "ted: A, actual: B" is what is left if somebody hasn't selected the beginning. A list with more values is something else.
    const alone = before && !before.role && !cell && !behind && (value.role === "found" || (value.role === "due" && said.strong)) && bare(lead) && !named && !(lead.includes("\n") && NAMES.test(clean.slice(Math.max(0, before.at - 240), before.at)));
    // "SHA256: …, SHA1: …" are values of the same file.
    value.alone = alone || Boolean(before?.alone && value.role && value.role === before.role && !said.label);
    const past = value.alone && sizes.get(value.hex.length).size === 2 ? latest.get(value.hex.length) : undefined, rival = values[past];
    if (rival && same(rival, value) && !rival.role) {
      sure = true;
      if (value.role === "found") for (let j = past, seen = new Set(); j >= 0 && !values[j].role && !seen.has(values[j].hex.length); j--) seen.add(values[j].hex.length), due.add(values[j].hex);
    }
    // "pected: A, B. Computed: C"
    if (alone && value.role === "found" && said.strong && before.also) for (let j = i - 1, on = (sure = true); on; j--) (on = values[j].also), due.add(values[j].hex);
    latest.set(value.hex.length, i);
    // "hash mismatch: A != B"
    if (before && same(before, value) && !before.role && !value.role && !(before.unlike && AND.test(lead)) && ((value.fails && !apart(before, value, lead)) || before.heads || BETWEEN.test(lead) || APART.test(after) || (before.fails && !(before.named && named) && (VERSUS.test(`0${lead}`) || (lead.length <= 32 && (plain || AND.test(lead))))))) {
      sure = true;
      // "The checksums do not match: A != B" says nothing about A either.
      if (loose.at(-1) === before) loose.pop();
    } else if (value.unlike && !value.role) loose.push(value);
    if (below && !value.role) blocks[block].values.push({ hex: value.hex, listed: named || NAMES.test(lead), beside: besideOf(lead) + value.named, close: follows(clean.slice(blocks[block].at, value.at)) });
    end = value.end + (behind?.[0].length || tail?.length || 0);
    before = value;
  }
  // Below "SHA256 mismatch", two values are those of the same file. A list has a name or another word beside each of its values.
  for (const block of blocks) for (const size of LENGTHS) {
    const below = block.values.filter(({ hex }) => hex.length === size), count = new Set(below.map(({ hex }) => hex)).size, words = new Map();
    for (const { hex, beside } of below) words.set(beside, (words.get(beside) || new Set()).add(hex));
    if (count && ((below[0].close && (block.only || sizes.get(size).size === 1)) || (count === 2 && !below.every(({ listed }) => listed)) || [...words.values()].some((digits) => digits.size > 1))) sure = true;
  }
  // A pasted terminal: the line of the list, that of the file at hand, and "tool.zip: FAILED"
  if (REFUSED.test(clean)) {
    const names = new Map();
    for (const { named, hex, role } of values) if (named && !role) names.set(`${named} ${hex.length}`, (names.get(`${named} ${hex.length}`) || new Set()).add(hex));
    const all = [...names.values()];
    if (all.some((digits) => digits.size > 1)) (sure = true), all.filter((digits) => digits.size === 1).forEach(([hex]) => due.add(hex));
  }
  // "Manifest: A Chunk: B", "MISSING  A  tool.zip, NEW  B  tool.zip": no word this page knows, but a failed check is named beside two values of one file.
  if (!sure) for (const [size, pair] of sizes) if (pair.size === 2) {
    const both = values.filter(({ hex }) => hex.length === size), names = new Set(both.map(({ named, title, above }) => named || title || above)), one = names.size === 1 && !names.has("");
    if ((one || ![...names].every((name) => ENTRY.test(name))) && refusedNear(clean, both[0].at, both.at(-1).end, one ? 4 : 1)) sure = true;
  }
  // "The checksum did not match A; it was B"
  if (!due.size) for (const { hex } of loose) due.add(hex);
  // If there are just two, what is known of one says something about the other: "Expected: A", "Mine: B"
  const told = sure;
  for (const pair of sizes.values()) if (pair.size === 2) for (const [one, other] of [[...pair], [...pair].reverse()]) {
    if (due.has(other) || found.has(other) || more.has(other)) continue;
    if (firm.has(one)) sure = true;
    if (found.has(one) && !due.has(one) && (own.has(one) || told)) due.add(other);
  }
  // "Computed by …: A (setup.exe), provided by …: B (vendor.zip)" are two files.
  const about = (role) => new Set(values.filter((value) => value.role === role).map(({ named }) => named)), names = about("due"), others = about("found"), two = !names.has("") && !others.has("") && ![...names].some((name) => others.has(name));
  if (!sure && !(due.size && [...found].some((hex) => !due.has(hex)) && !two)) return null;
  return { due, found, open: new Set(values.map(({ hex }) => hex).filter((hex) => !due.has(hex) && !found.has(hex))) };
}
