# Quran data sources and audit status

This file records provenance and validation only. It does not contain Quran,
translation, or tafsir text.

## Arabic text

- Input: owner-supplied `quran-uthmani.txt`, format `surah|ayah|Arabic text`.
- SHA-256: `691da5e891527d558882c388704f51fc1a87b99591951e707e47eefd562dd345`.
- Validation: 114 ordered surahs and 6,236 ordered ayahs; first record is
  1:1, last record is 114:6, and the input begins at Al-Fatihah. No
  pre-Fatihah material is included.
- Preserve the source text exactly, including diacritic variants. Edition,
  publisher, and redistribution terms have not been independently recorded.

## Indonesian translation

- Input: owner-supplied `id.indonesian.txt`, format `surah|ayah|text`.
- After metadata/comment lines are excluded, the file has 6,236 valid verse
  records covering 114 surahs, from 1:1 through 114:6.
- The header identifies the Indonesian Ministry of Religious Affairs as
  translator, `id.indonesian` as the translation ID, Tanzil.net as source,
  and 4 June 2010 as the update date.
- Full input SHA-256:
  `f5044e5de517646ac056d0c32843a61b4e7d07d47e941f7835b0412400b40473`.
- Normalized data-record SHA-256 after comments/metadata are removed:
  `b7741eaef7d43256c718a71e0adfa9cd368125db5cd37b97aa52fa36c5bb63c8`.
- The copied raw file has a different hash from an earlier audit; its 6,236
  normalized data records match the previously recorded record hash. The
  current copied file hash above is authoritative for this build.
- The owner confirms publication/redistribution permission for the
  Indonesian translation and tafsir materials on this site. Permission
  documents have not been attached or independently reviewed; retain source
  attribution and record this as an owner-confirmed statement, not an
  independently verified license.

## Tanzil chapter and juz metadata

- Input: official `quran-data.xml`,
  <https://tanzil.net/res/text/metadata/quran-data.xml>.
- SHA-256:
  `8867c1d88191472adec9db694b3cd9f135b1a2ef580574d32cf888dcb22c5c7a`.
- The source declares metadata version `1.0`, copyright
  `(C) 2008-2009 Tanzil.info`, and license `cc-by`. The XML does not state a
  Creative Commons BY version; do not infer one.
- The parser validates 114 ordered chapter records, 6,236 chapter ayahs, and
  30 ordered juz starts. Juz ranges are calculated from the exact chapter
  counts and source start points.
- Preserve Tanzil attribution and source hash in generated data.

## Tafsir PDFs supplied by the owner

| Source ID | Folder contents | Pages | Selectable text | Pages without selectable text |
|---|---:|---:|---:|---:|
| `qurtubi` | 20 numbered PDFs | 18,327 | 18,277 pages (99.73%) | 50 pages |
| `tabari` | 26 numbered PDFs | 24,884 | 24,878 pages (99.98%) | 6 pages |
| `ibnKathir` | 8 volume folders split into 36 PDF parts | 4,865 | 0 pages (0%) | 4,865 pages |

The full page-by-page audit is stored outside the repository in
`quran-tafsir-audit.json` under the session files directory. The local
three-language pilot completed 68 pages per language (204 runs with no
execution errors). `ind+ara` was selected, with a 50% low-confidence
threshold. The OCR engine and Indonesian/Arabic models are installed locally;
the builder does not use a remote OCR service.

The no-text counts above are the baseline, not the final OCR fallback totals.
Qurthubi volume 14 pages 804 and 805 have selectable but corrupted text, so
the build also routes unusable text layers to local OCR.

The conservative audit found no explicit numeric surah-and-ayah mappings in
the Qurthubi or Thabari text. This does not block the selected reader design:
tafsir is navigated independently by source, volume, and PDF page, with no
guessed ayah-to-page associations.

Use the one-based PDF page as the navigational page number. Display a printed
book page number only when it is independently verified. Preserve the
mapping from source volume to PDF parts only when supported by the supplied
folder/file names or source pages; do not infer bibliographic details.

The PDFs total approximately 2.04 billion bytes. They remain local
processing inputs and are not copied into the runtime bundle. Record exact
publisher, editor/translator, edition, publication year, and required
attribution from source material when available. If a detail cannot be
established, omit that unsupported field and identify the source using its
supplied folder/file name. Use the one-based PDF page number for navigation;
display a printed page number only when independently verified. The owner
has confirmed publication/redistribution permission; supporting permission
documents have not been attached.

## Processing and publication status

- The selected design extracts selectable text from Qurthubi and Thabari;
  locally OCRs only pages with missing/unusable text; and OCRs Ibn Kathir
  pages after the representative pilot passes. OCR output must remain
  machine-labeled, with low-confidence warnings. A confidence score is not
  a correctness guarantee, and no human-review claim may be made without
  recorded review.
- The PDF text-quality gate rejects empty/control-corrupted text and
  whitespace-delimited tokens containing more than 40 Unicode letters or
  digits after punctuation is ignored. This catches severe word
  concatenation, including the reviewed Qurthubi v14 pages 804–805. It is a
  heuristic, not a general PDF text correctness check; readable-looking
  extracted text remains unverified against the page image.
- Every source page must appear in the generated page inventory as extracted
  text, OCR text, blank, or unavailable. Missing or unreadable pages are not
  silently dropped or filled with guessed text.
- The full static-data build is running locally after the representative
  `ind+ara` pilot. It extracts usable text from Qurthubi and Thabari, OCRs
  pages with missing/unusable text and all Ibn Kathir pages. Do not treat
  inventory totals as verified until the builder finishes and its manifest
  and page records are audited.
- OCR output remains machine-labeled, with warnings below 50% confidence.
  Confidence is not a correctness guarantee, and no human-review claim may
  be made without recorded review.
- Source PDFs and OCR page images are not runtime assets. The planned static
  corpus stores Quran/translation per ayah and tafsir per source page; it
  does not map tafsir pages to Quran ayahs.
- Quran, translation, and Tanzil parsers, search-only normalization, the
  same-origin static data client, Quran UI integration, and retirement of
  the legacy Quran API routes have been implemented. Focused tests cover
  source parsing, data validation, UI, and static architecture. Full corpus
  generation and manifest/page-count verification are still pending.
- Before public distribution, record exact source title/edition and
  attribution requirements alongside the owner-confirmed permission
  statement. Do not claim independent rights verification.
