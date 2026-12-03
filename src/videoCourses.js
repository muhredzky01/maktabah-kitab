import courseData from "./videoCourses.json" with { type: "json" };
import { normalizeSearchText } from "./searchText.js";

const driveFileIdPattern = /^[a-zA-Z0-9_-]+$/;
const courseMediaKeyPattern = /^courses\/(?:kafiyah|awamil|maksud|bina)\/[1-9]\d*\.mp4$/;
const thirdAccountMediaKeyPattern = /^kitap-third\/kafiyah\/55\.mp4$/;
const kitapMediaKeyPattern =
  /^kitap(?:-primary)?\/(?:alaka|amali|isagoci|menar|metni-akaid|nurul-izah|izhar|kuduri-serif|talhis)\/[1-9]\d*\.mp4$/;
const lessonSearchIndex = new WeakMap();
const searchableTextPattern = /[^\p{L}\p{N}]+/gu;

const courseMetadata = Object.freeze({
  kafiyah: {
    arabicTitle: "الكافية",
    description: {
      id: "Kajian nahwu tingkat lanjut dari kitab al-Kāfiyah karya Ibn al-Ḥājib.",
      tr: "İbnü'l-Hâcib'in el-Kâfiye eserinden ileri düzey nahiv çalışması.",
      en: "Advanced Arabic syntax based on Ibn al-Hajib's al-Kafiyah.",
      ar: "دراسة متقدمة في النحو من كتاب الكافية لابن الحاجب."
    }
  },
  awamil: {
    arabicTitle: "العوامل",
    description: {
      id: "Pengenalan amil nahwu dan pengaruhnya terhadap i'rab.",
      tr: "Nahivdeki amiller ve i'rab üzerindeki etkilerine giriş.",
      en: "An introduction to grammatical operators and their effect on Arabic inflection.",
      ar: "مدخل إلى العوامل النحوية وأثرها في الإعراب."
    }
  },
  maksud: {
    arabicTitle: "المقصود",
    description: {
      id: "Kajian dasar ilmu sarf dan perubahan bentuk kata Arab.",
      tr: "Arapça kelime biçimlerini ve sarf değişimlerini ele alan temel çalışma.",
      en: "A foundational study of Arabic morphology and word-form changes.",
      ar: "دراسة أساسية في الصرف العربي وتحولات صيغ الكلمات."
    }
  },
  bina: {
    arabicTitle: "البناء",
    description: {
      id: "Pola pembentukan kata dan latihan tasrif dalam bahasa Arab.",
      tr: "Arapçada kelime kalıpları ve tasrif alıştırmaları.",
      en: "Arabic word patterns and conjugation practice.",
      ar: "أوزان الكلمات العربية وتدريبات التصريف."
    }
  },
  alaka: {
    arabicTitle: "العنوان العربي بحاجة إلى التحقق",
    needsDescriptionReview: true,
    description: {
      id: "Isi pelajaran untuk kitab Alaka belum diverifikasi; ringkasan menunggu pemeriksaan materi.",
      tr: "Alaka kitabının ders içeriği henüz doğrulanmadı; özet materyal incelemesini bekliyor.",
      en: "The Alaka lesson content has not been verified; its summary awaits review.",
      ar: "لم يتم التحقق من محتوى دروس كتاب ألاكه؛ والملخص بانتظار المراجعة."
    }
  },
  amali: {
    arabicTitle: "العنوان العربي بحاجة إلى التحقق",
    needsDescriptionReview: true,
    description: {
      id: "Isi pelajaran untuk kitab Amali belum diverifikasi; ringkasan menunggu pemeriksaan materi.",
      tr: "Amali kitabının ders içeriği henüz doğrulanmadı; özet materyal incelemesini bekliyor.",
      en: "The Amali lesson content has not been verified; its summary awaits review.",
      ar: "لم يتم التحقق من محتوى دروس كتاب أمالي؛ والملخص بانتظار المراجعة."
    }
  },
  isagoci: {
    arabicTitle: "إيساغوجي",
    description: {
      id: "Pengantar dasar ilmu mantiq yang dikenal sebagai Isagoci.",
      tr: "İsagoci adıyla bilinen mantık ilmine temel bir giriş.",
      en: "A foundational introduction to logic through the text known as Isagoge.",
      ar: "مدخل أساسي إلى علم المنطق من خلال متن إيساغوجي."
    }
  },
  menar: {
    arabicTitle: "المنار",
    description: {
      id: "Kajian usul fikih melalui kitab Menar al-Anwar karya al-Nasafi.",
      tr: "Nesefî'nin Menârü'l-Envâr eseri üzerinden Hanefî fıkıh usulü çalışması.",
      en: "Hanafi legal theory studied through al-Nasafi's Manar al-Anwar.",
      ar: "دراسة أصول الفقه الحنفي من خلال كتاب منار الأنوار للنسفي."
    }
  },
  "metni-akaid": {
    arabicTitle: "متن العقائد",
    description: {
      id: "Pokok akidah Islam dalam matan karya Najmuddin al-Nasafi.",
      tr: "Necmeddin en-Nesefî'nin metninde İslam akaidinin temel konuları.",
      en: "Core Islamic creed topics in the text by Najm al-Din al-Nasafi.",
      ar: "أصول العقيدة الإسلامية في متن نجم الدين النسفي."
    }
  },
  "nurul-izah": {
    arabicTitle: "نور الإيضاح",
    description: {
      id: "Fiqih ibadah mazhab Hanafi karya Hasan al-Shurunbulali, meliputi taharah dan salat.",
      tr: "Hasan eş-Şürünbülâlî'nin taharet ve namaz konularını içeren Hanefî ibadet fıkhı.",
      en: "Hanafi worship law by Hasan al-Shurunbulali, including purification and prayer.",
      ar: "فقه العبادات الحنفي للحسن الشرنبلالي، ويشمل الطهارة والصلاة."
    }
  },
  izhar: {
    arabicTitle: "الإظهار",
    description: {
      id: "Kajian nahwu melalui kitab İzhar; rincian pelajaran mengikuti materi video.",
      tr: "İzhar kitabı üzerinden nahiv çalışması; ders ayrıntıları videolardaki içeriğe bağlıdır.",
      en: "Arabic syntax through the Izhar text; lesson details follow the video material.",
      ar: "دراسة النحو من خلال كتاب الإظهار؛ وتفاصيل الدروس بحسب محتوى الفيديو."
    }
  },
  "kuduri-serif": {
    arabicTitle: "القدوري",
    description: {
      id: "Kajian fikih mazhab Hanafi melalui Mukhtasar al-Quduri.",
      tr: "Muhtasaru'l-Kudûrî üzerinden Hanefî fıkhı çalışması.",
      en: "Hanafi jurisprudence studied through Mukhtasar al-Quduri.",
      ar: "دراسة الفقه الحنفي من خلال مختصر القدوري."
    }
  },
  talhis: {
    arabicTitle: "التلخيص",
    description: {
      id: "Pengantar balaghah melalui kitab Talhis; rincian pelajaran mengikuti materi video.",
      tr: "Telhis kitabı üzerinden belagat çalışması; ders ayrıntıları videolardaki içeriğe bağlıdır.",
      en: "An introduction to rhetoric through the Talkhis text; lesson details follow the videos.",
      ar: "مدخل إلى البلاغة من خلال كتاب التلخيص؛ وتفاصيل الدروس بحسب محتوى الفيديو."
    }
  }
});

function isPublicBlobUrl(value) {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".public.blob.vercel-storage.com") &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export const videoCourses = Object.freeze(
  courseData.map((course) => {
    const metadata = courseMetadata[course.id];
    if (!metadata) throw new Error(`Missing course metadata for ${course.id}.`);
    const lessonNumbers = course.lessonNumbers ??
      Array.from({ length: course.lessonCount }, (_, index) => index + 1);
    return Object.freeze({
      ...course,
      ...metadata,
      description: Object.freeze(metadata.description),
      lessonNumbers,
      lessons: Object.freeze(
        lessonNumbers.map((number) => {
          const lesson = Object.freeze({
            id: `${course.id}-${number}`,
            title: `${course.title} — Pelajaran ${number}`,
            category: course.title,
            courseId: course.id,
            mediaSource: course.mediaSourceOverrides?.[String(number)] ?? course.mediaSource ?? "courses",
            number,
            fileName: `${number}.mp4`,
            fileId: course.fileIds[String(number)] ?? null,
            mediaKey: course.mediaKeys[String(number)] ?? null,
            blobUrl: course.blobUrls[String(number)] ?? null,
            blobDownloadUrl: course.blobDownloadUrls[String(number)] ?? null
          });
          lessonSearchIndex.set(lesson, {
            searchableText: normalizeSearchText(
              `${lesson.title} ${lesson.category} ${lesson.fileName}`
            ).replace(searchableTextPattern, " "),
            lessonCategory: normalizeSearchText(lesson.category)
          });
          return lesson;
        })
      )
    });
  })
);

export function filterVideoLessons(lessons, { query = "", category = "" } = {}) {
  const normalizedQuery = normalizeSearchText(query).replace(searchableTextPattern, " ").trim();
  const normalizedCategory = normalizeSearchText(category);

  return lessons.filter((lesson) => {
    let searchIndex = lessonSearchIndex.get(lesson);
    if (!searchIndex) {
      searchIndex = {
        searchableText: normalizeSearchText(
          `${lesson.title} ${lesson.category} ${lesson.fileName}`
        ).replace(searchableTextPattern, " "),
        lessonCategory: normalizeSearchText(lesson.category)
      };
      lessonSearchIndex.set(lesson, searchIndex);
    }
    return (
      (!normalizedQuery || searchIndex.searchableText.includes(normalizedQuery)) &&
      (!normalizedCategory || searchIndex.lessonCategory === normalizedCategory)
    );
  });
}

export function getVideoPreviewUrl(lesson) {
  if (!lesson || typeof lesson.fileId !== "string" || !driveFileIdPattern.test(lesson.fileId)) {
    return null;
  }

  return `https://drive.google.com/file/d/${lesson.fileId}/preview`;
}

export function getVideoMediaUrl(
  lesson,
  mediaBaseUrl,
  kitapMediaBaseUrl = "",
  kitapPrimaryMediaBaseUrl = "",
  kitapThirdMediaBaseUrl = ""
) {
  if (isPublicBlobUrl(lesson?.blobUrl)) return new URL(lesson.blobUrl).href;
  if (lesson?.blobUrl) return null;

  if (
    typeof lesson?.mediaKey !== "string" ||
    !(lesson.mediaSource === "kitap"
      ? kitapMediaKeyPattern.test(lesson.mediaKey)
      : lesson.mediaSource === "kitap-third"
        ? thirdAccountMediaKeyPattern.test(lesson.mediaKey)
        : courseMediaKeyPattern.test(lesson.mediaKey))
  ) {
    return null;
  }

  try {
    const isKitap = lesson.mediaSource === "kitap";
    const base = new URL(
      lesson.mediaSource === "kitap-third"
        ? kitapThirdMediaBaseUrl
        : isKitap
        ? lesson.mediaKey.startsWith("kitap-primary/")
          ? kitapPrimaryMediaBaseUrl
          : kitapMediaBaseUrl
        : mediaBaseUrl
    );
    const isLocalDevelopment =
      base.protocol === "http:" &&
      ["localhost", "127.0.0.1"].includes(base.hostname);
    if ((base.protocol !== "https:" && !isLocalDevelopment) || base.username || base.password) {
      return null;
    }

    return new URL(lesson.mediaKey, `${base.origin}/`).href;
  } catch {
    return null;
  }
}

export function getVideoDownloadUrl(
  lesson,
  mediaBaseUrl,
  kitapMediaBaseUrl = "",
  kitapPrimaryMediaBaseUrl = "",
  kitapThirdMediaBaseUrl = ""
) {
  if (lesson?.blobUrl) {
    return isPublicBlobUrl(lesson.blobDownloadUrl) ? new URL(lesson.blobDownloadUrl).href : null;
  }

  const mediaUrl = getVideoMediaUrl(
    lesson,
    mediaBaseUrl,
    kitapMediaBaseUrl,
    kitapPrimaryMediaBaseUrl,
    kitapThirdMediaBaseUrl
  );
  if (!mediaUrl) return null;

  const downloadUrl = new URL(mediaUrl);
  downloadUrl.searchParams.set("download", "1");
  return downloadUrl.href;
}
