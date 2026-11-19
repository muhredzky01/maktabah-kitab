import { isExcludedCatalogBook } from "./catalogExclusions.js";

export const catalogSubjectIds = [
  "tafsir",
  "fikih-hukum-islam",
  "quran",
  "tajwid-qiraat",
  "usul-fikih",
  "hadis",
  "usul-hadis",
  "aqidah-kalam",
  "bahasa-arab",
  "sejarah-tarikh",
  "dakwah",
  "tanya-jawab-islam"
];

const subjectRules = [
  {
    subjectId: "usul-hadis",
    pattern: /(?:(?:ulumul?|ilmu|ushul|usul|kritik|takhrij)\s+(?:al\s+)?(?:hadis|hadith|hadits)|dirasah al asanid|مصطلح الحديث|أصول الحديث|علوم الحديث|تخريج الحديث|نقد الحديث)/u
  },
  {
    subjectId: "usul-fikih",
    pattern: /(?:ushul(?:ul)? fiqh|usul al fiqh|usul fiqh|ushul fiqih|usul fikih|mirkatul vusul|maqashid syari|أصول الفقه|مقاصد الشريعة)/u
  },
  {
    subjectId: "tajwid-qiraat",
    pattern: /(?:tajwid|qira.?at|qira.?ah|tahsin|iqra|tilawati|tuhfatul athfal|jazariyyah|elif cuzu|تجويد|القراءات|قراءة|قراءات)/u
  },
  {
    subjectId: "tafsir",
    pattern: /(?:tafsir|tefsir|bahrul medid|hulasatul? bayan|hulasat.*beyan|ruhul beyan|e?s?bab.?i nuzul|asbab(?:un)? nuzul|ulumul? tafsir|تفسير|التفسير|أسباب النزول)/u
  },
  {
    subjectId: "hadis",
    pattern: /(?:hadis|hadith|hadits|sahih|sahihi|sunan|sunen|muwatta|muvatta|riyazussalihin|bulughul? maram|bulugu.?l.?meram|musdedi.?ahmed|musned.?i.?ahmed|shua.?bul iman|suabul iman|الحديث|حديث|سنن|صحيح|الموطأ)/u
  },
  {
    subjectId: "fikih-hukum-islam",
    pattern: /(?:camiul ahkam.*(?:qur|kur)|durer(?:ul hukkam)?|ahkam.*mecelle|فقه|الفقه|أحكام|الفتوحات الفقهية)/u
  },
  {
    subjectId: "quran",
    pattern: /(?:\b(?:al[\s_-]?)?(?:qur|kur)[\s_'’‘-]?an(?:ic)?\b|mushaf|tibyan.*ulum.*kur|el.?itkan|al.?itqan|القرآن|القران|علوم القرآن|المصحف)/u
  },
  {
    subjectId: "tanya-jawab-islam",
    pattern: /(?:tanya jawab|tanya-jawab|fatwa|fatawa|mas.?alah|jawab(?:an)?|question and answer|فتوى|فتاوى|سؤال|جواب|مسائل)/u
  },
  {
    subjectId: "fikih-hukum-islam",
    pattern: /(?:fiqh|fiqih|fikih|fikh|kuduri|helal|haram|hukum islam|hukum keluarga islam|hukum perkawinan|syariah|sharia|ibadah|shalat|sholat|puasa|zakat|haji|umrah|kurban|qurban|jenazah|munakahat|mawaris|muamalat|waqaf|thaharah|فقه|الفقه|أحكام|الفتوحات الفقهية)/u
  },
  {
    subjectId: "aqidah-kalam",
    pattern: /(?:aqidah|aqaid|aqo.?id|akidah|akaid|nazmul feraid|maturidiyye|ashariyy?e|ilmu kalam|kalam|syarhu? al.?aqa.?id|aqa.?id|العقيدة|عقيدة|الكلام|كلام|العقائد)/u
  },
  {
    subjectId: "bahasa-arab",
    pattern: /(?:bahasa arab|arabic|arabca|arapca|arapça|nahwu|nahw|sharaf|sharf|sarf|balaghah|balagha|alfiyah|molla cam(?:i)?|ahter.?i kebir|i.?rab|linguistik bahasa arab|mu.?jam|kamus arab|arab grammar|النحو|الصرف|البلاغة|إعراب|معجم|المفردات|اللغة العربية)/u
  },
  {
    subjectId: "sejarah-tarikh",
    pattern: /(?:sejarah(?: islam| kebudayaan islam| peradaban islam)?|islam tarihi|tarikh|sirah|kelengkapan tarikh|kisah(?:s)?(?: al)?|tabakat|hayat(?:u|us)? sahabat|hayatussahabe|hilyetul evliya|tabakatus sufiyye|kisasi enbiya|biografi|التاريخ|السيرة|طبقات|قصص الأنبياء)/u
  },
  {
    subjectId: "dakwah",
    pattern: /(?:ilmu dakwah|dakwah|khutbah|kultum|ceramah|maulid|nasihat|sohbetler|kaside.?i burde|ihya(?:u| ulum| tercume)|mektubat|الدعوة|خطبة)/u
  }
];

const sourceCategorySubjects = new Map([
  ["Pernikahan", "fikih-hukum-islam"],
  ["Tasawuf", "dakwah"],
  ["الاخلاق", "dakwah"],
  ["Shalawat Nabi", "dakwah"],
  ["Rotib", "dakwah"],
  ["الاصول", "usul-fikih"],
  ["Ilmu Falak", "fikih-hukum-islam"],
  ["Logika, Mantiq", "aqidah-kalam"],
  ["Ilmu Mantik & Logika", "aqidah-kalam"],
  ["فتوحات المكية", "dakwah"],
  ["رجب", "hadis"],
  ["حول الوقف", "fikih-hukum-islam"],
  ["زاد المعاد", "sejarah-tarikh"],
  ["عن فاطمة", "sejarah-tarikh"],
  ["شرح الحكم", "dakwah"],
  ["الفوائد الشاطرية", "dakwah"],
  ["حكم", "dakwah"],
  ["شجرة المعارف", "aqidah-kalam"],
  ["ميزان الكبرى", "fikih-hukum-islam"],
  ["Studi Islam", "dakwah"]
].map(([category, subjectId]) => [normalizeForClassification(category), subjectId]));

const reviewedTitleSubjects = new Map([
  ["15- كبرى اليقينيات الكونية", "aqidah-kalam"],
  ["Abwabul Faraj", "dakwah"],
  ["Adab Ad Daris wa Al Mudarris", "dakwah"],
  ["Al Firasah - Ar Razi", "dakwah"],
  ["Al Firasah - Ibn Qayyim", "dakwah"],
  ["Al Kaba'ir - Adz Dzahabi", "dakwah"],
  ["Al Kharidah Al Bahiyyah", "aqidah-kalam"],
  ["Al Madkhal ilaa 'Ilm Ad Da'wah", "dakwah"],
  ["Al-Mahfuzhat Kata-Kata Mutiara", "bahasa-arab"],
  ["Ar Rahiq Al Makhtum", "sejarah-tarikh"],
  ["Ar Risalah", "usul-fikih"],
  ["Ar Riyadh Al Badi'ah", "fikih-hukum-islam"],
  ["Asy Syamail Al Muhammadiyyah", "hadis"],
  ["At Tawwabin", "sejarah-tarikh"],
  ["Ath Thibb An Nabawi", "hadis"],
  ["Ayyuhal Walad", "dakwah"],
  ["Beginilah Rasulullah SAW Bersama Keluarganya", "dakwah"],
  ["Belajar Parenting Anak dari Lukman Al Hakim", "dakwah"],
  ["Bughyah Al Mutathawwi' fi Shalah At Tathawwu'", "fikih-hukum-islam"],
  ["Cara Rasulullah SAW Mendidik Anak", "dakwah"],
  ["Dala'il Al Khairat", "dakwah"],
  ["Diwan Al Imam Asy Syafi'i", "dakwah"],
  ["Durratun Nashihin", "dakwah"],
  ["Fathul Izar", "fikih-hukum-islam"],
  ["Fathul Qorib Aghitsna", "fikih-hukum-islam"],
  ["Futuh Al Ghaib", "dakwah"],
  ["Ihya' Ulumiddin", "dakwah"],
  ["Islamic Montessori for 0-3 Years Old", "dakwah"],
  ["Jauhar Al Maknun", "bahasa-arab"],
  ["Jurus Jitu Mendidik Anak dalam Kandungan Secara Islami", "dakwah"],
  ["Kitab Alala", "dakwah"],
  ["Maqoshid Syari'ah Islamiyah", "usul-fikih"],
  ["Memahami Alfiyyah Malik juz 1", "bahasa-arab"],
  ["Memahami Alfiyyah Malik juz 2", "bahasa-arab"],
  ["Memahami Alfiyyah Malik juz 3", "bahasa-arab"],
  ["Mencontek Cara Rasulullah Mendidik Anak", "dakwah"],
  ["Mendidik Buah Hati Ala Rasulullah", "dakwah"],
  ["Metode Nabi Muhammad SAW dalam Mendidik Anak", "dakwah"],
  ["Minhaj Al 'Abidin", "dakwah"],
  ["Minhaj An Nabiy fi Ad Da'wah", "dakwah"],
  ["Nasha'ih Ad Diniyyah", "dakwah"],
  ["Nasha'ih Al 'Ibad", "dakwah"],
  ["Nashoihul Ibad makna petuk", "dakwah"],
  ["Nurul Yaqin", "sejarah-tarikh"],
  ["Qami'ut Thughyan makna petuk", "aqidah-kalam"],
  ["Qishshah Al Mi'raj", "sejarah-tarikh"],
  ["Qurratul 'Uyun", "fikih-hukum-islam"],
  ["Ratib Al Haddad", "dakwah"],
  ["Risalah Ahlus Sunnah wa Al Jama'ah", "aqidah-kalam"],
  ["Risalah Al Mu'awanah", "dakwah"],
  ["Rumus Haidh", "fikih-hukum-islam"],
  ["Shaidul Khathir", "dakwah"],
  ["Sirr Al Asrar", "dakwah"],
  ["Smart Islamic Parenting", "dakwah"],
  ["Syarah Hikam Atha'iyyah", "dakwah"],
  ["Syarah Uqudul Lujain", "fikih-hukum-islam"],
  ["Tadzkirah As Sami' wa Al Mutakallim", "dakwah"],
  ["Tanbih Al Ghafilin", "dakwah"],
  ["Terj Al Madkhal ilaa 'Ilm Ad Da'wah", "dakwah"],
  ["Terj Ar Rahiq Al Makhtum", "sejarah-tarikh"],
  ["Terj Asy Syamail Al Muhammadiyyah", "hadis"],
  ["Terj Ayyuhal Walad", "dakwah"],
  ["Terj Dala'il Al Khairat", "dakwah"],
  ["Terj Durratun Nashihin", "dakwah"],
  ["Terj Fathul Izar", "fikih-hukum-islam"],
  ["Terj Minhaj An Nabiy fi Ad Da'wah", "dakwah"],
  ["Terj Mukhtashar Abi Jamrah", "hadis"],
  ["Terj Mukhtashar Shahih Muslim", "hadis"],
  ["Terj Nazham Maqshud", "bahasa-arab"],
  ["Terj Nurul Yaqin", "sejarah-tarikh"],
  ["Terj Ratib Al Haddad", "dakwah"],
  ["Terj Shaidul Khathir", "dakwah"],
  ["Terj Syarah Ratib Al Haddad", "dakwah"],
  ["Terj Syarah Uqudul Lujain", "fikih-hukum-islam"],
  ["Terj ʿUqala Al Majanin", "sejarah-tarikh"],
  ["Tsimarul Yani'ah makna petuk", "fikih-hukum-islam"],
  ["Uqudul Lujain makna petuk", "fikih-hukum-islam"],
  ["Wasiat Rasulullah Tentang Anak Cara Islami Mengasuh & Mendidik Anak", "dakwah"],
  ["ʿUqala Al Majanin", "sejarah-tarikh"],
  ["أدب الدنيا والدين", "dakwah"],
  ["إبعاد الغمم عن إيقاظ الهمم", "dakwah"],
  ["إرشاد الاخوان في بيان شرب القهوة والدخان", "fikih-hukum-islam"],
  ["إرشاد العباد إلى سبيل الرشاد", "dakwah"],
  ["إيقاظ الهمم في شرح الحكم", "dakwah"],
  ["الأساليب النبوية في تربية الأولاد والذرية", "dakwah"],
  ["الرد الجميل لإلهية عيسى بصريح الإنجيل", "aqidah-kalam"],
  ["الشفا بتعريف حقوق المصطفى", "hadis"],
  ["العلماء المجددون", "sejarah-tarikh"],
  ["الغنية لطالبي طريق الحق ج 1", "dakwah"],
  ["الغنية لطالبي طريق الحق ج 2", "dakwah"],
  ["الكفاية في معرفة أصول علم الرواية 1", "usul-hadis"],
  ["الكفاية في معرفة أصول علم الرواية 2", "usul-hadis"],
  ["المرشد المعين على الضروري من علوم الدين", "fikih-hukum-islam"],
  ["المعين في بيان حقوق الزوجين", "fikih-hukum-islam"],
  ["المنتخبات في المحفوظات ج 1", "bahasa-arab"],
  ["المنتخبات في المحفوظات ج 2", "bahasa-arab"],
  ["المنتقيات الرضية من المواعظ السلفية", "dakwah"],
  ["المنهج السوي", "dakwah"],
  ["الوابل الصيب ورافع الكلم الطيب", "dakwah"],
  ["تبيين العجب بما ورد في شهر رجب", "hadis"],
  ["تراجم", "sejarah-tarikh"],
  ["تنقيح القول", "hadis"],
  ["جمهرة مقالات ورسائل الشيخ الإمام محمد الطاهر ابن عاشور", "dakwah"],
  ["حاشية أبي البركات على قصة المعراج", "sejarah-tarikh"],
  ["حاشية الباجوري على أم البراهين", "aqidah-kalam"],
  ["حاشية الدسوقي على أم البراهين", "aqidah-kalam"],
  ["حق الزوجين في حل عصمة الزوجية", "fikih-hukum-islam"],
  ["حقوق الزوجية - عطية صقر", "fikih-hukum-islam"],
  ["حقوق الزوجين - خولة بشير عابدين", "fikih-hukum-islam"],
  ["حكم الوصية الواجبة", "fikih-hukum-islam"],
  ["شرح إرشاد الاخوان في بيان شرب القهوة والدخان", "fikih-hukum-islam"],
  ["شرح البردة للباجوري", "dakwah"],
  ["شرح الحكم العطائية للزروق", "dakwah"],
  ["شرح الحكم العطائية للسندي", "dakwah"],
  ["شرح فضل الإسلام", "aqidah-kalam"],
  ["طلب السلامة في ترك الإمامة", "fikih-hukum-islam"],
  ["فتح العلي", "fikih-hukum-islam"],
  ["قصة المعراج لنجم الدين الغيطي", "sejarah-tarikh"],
  ["للرجال فقط", "fikih-hukum-islam"],
  ["لسان العرب - دار المعارف", "bahasa-arab"],
  ["متممة التحفة السنية", "bahasa-arab"],
  ["مختصر شرح الخريدة البهية", "aqidah-kalam"],
  ["مراح لبيد ج 1", "tafsir"],
  ["مراح لبيد ج 2", "tafsir"],
  ["مصائب الإنسان من مكائد الشيطان", "dakwah"],
  ["مقامات الزمخشري", "bahasa-arab"],
  ["مواعظ الإمام ابن الجوزي", "dakwah"],
  ["مواعظ الصالحين والصالحات - هاني الحاج", "dakwah"],
  ["مواعظ الصحابة - صالح الشامي", "dakwah"],
  ["نصائح الجيلاني", "dakwah"],
  ["نصرة القولين للإمام الشافعي", "fikih-hukum-islam"]
].map(([title, subjectId]) => [normalizeForClassification(title), subjectId]));

function normalizeForClassification(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLocaleLowerCase("id")
    .replace(/ı/gu, "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function getSourceParts(sourcePath) {
  if (Array.isArray(sourcePath)) return sourcePath.filter((part) => typeof part === "string");
  if (typeof sourcePath === "string") return sourcePath.split(/[\\/]+/u).filter(Boolean);
  return [];
}

export function classifyCatalogItem({ title = "", sourcePath = [] } = {}) {
  const parts = getSourceParts(sourcePath);
  const category = parts.at(-1) ?? "";
  if (isExcludedCatalogBook({ title, category, path: parts })) {
    return { disposition: "exclude", reason: "prohibited-subject" };
  }

  const normalizedTitle = normalizeForClassification(title);
  const reviewedSubjectId = reviewedTitleSubjects.get(normalizedTitle);
  const titleRule = reviewedSubjectId
    ? { subjectId: reviewedSubjectId }
    : subjectRules.find(({ pattern }) => pattern.test(normalizedTitle));
  const searchablePath = normalizeForClassification(parts.join(" "));
  const pathRule = subjectRules.find(({ pattern }) => pattern.test(searchablePath));
  const subjectId =
    titleRule?.subjectId ??
    sourceCategorySubjects.get(normalizeForClassification(category)) ??
    pathRule?.subjectId;
  if (!subjectId) return { disposition: "review", subjectId: null };
  return { disposition: "include", subjectId };
}

export function curateCatalogBooks(books) {
  if (!Array.isArray(books)) throw new TypeError("Daftar buku katalog tidak valid.");

  return books.flatMap((book) => {
    const sourcePath = Array.isArray(book.path)
      ? book.path.slice(0, -1)
      : [book.category].filter(Boolean);
    if (sourcePath.length === 0 && book.category) sourcePath.push(book.category);
    const classification = classifyCatalogItem({ title: book.title, sourcePath });
    if (classification.disposition === "exclude") return [];

    return [{
      ...book,
      subjectId: classification.subjectId,
      curationStatus: classification.disposition === "review" ? "needs-review" : "classified"
    }];
  });
}
