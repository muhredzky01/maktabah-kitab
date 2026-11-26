// Script to add new Hadis books from Drive to books.json
// Run: node scripts/add-hadis-books.mjs

import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const booksPath = join(__dirname, '..', 'src', 'books.json');

const newBooks = [
  // Terjemah Shahih Bukhari (7 jilid) - bahasa Indonesia
  {
    id: "1eCh8WErd-kz1pAA7tUN5IVhpat2IjYNw",
    title: "Terjemah Shahih Bukhari Jilid 1",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_1.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1eCh8WErd-kz1pAA7tUN5IVhpat2IjYNw/view",
    previewUrl: "https://drive.google.com/file/d/1eCh8WErd-kz1pAA7tUN5IVhpat2IjYNw/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1eCh8WErd-kz1pAA7tUN5IVhpat2IjYNw"
  },
  {
    id: "1a_PMBdc1loVYUjK8YxVrCw060EDUQUhV",
    title: "Terjemah Shahih Bukhari Jilid 2",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_2.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1a_PMBdc1loVYUjK8YxVrCw060EDUQUhV/view",
    previewUrl: "https://drive.google.com/file/d/1a_PMBdc1loVYUjK8YxVrCw060EDUQUhV/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1a_PMBdc1loVYUjK8YxVrCw060EDUQUhV"
  },
  {
    id: "1vpbwiA43uSVOubu3Kvcrr3VnZ7l9FvPm",
    title: "Terjemah Shahih Bukhari Jilid 3",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_3.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1vpbwiA43uSVOubu3Kvcrr3VnZ7l9FvPm/view",
    previewUrl: "https://drive.google.com/file/d/1vpbwiA43uSVOubu3Kvcrr3VnZ7l9FvPm/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1vpbwiA43uSVOubu3Kvcrr3VnZ7l9FvPm"
  },
  {
    id: "1PhGvOd6GufTjUK8V4KoUjEU4b_HzgC3E",
    title: "Terjemah Shahih Bukhari Jilid 4",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_4.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1PhGvOd6GufTjUK8V4KoUjEU4b_HzgC3E/view",
    previewUrl: "https://drive.google.com/file/d/1PhGvOd6GufTjUK8V4KoUjEU4b_HzgC3E/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1PhGvOd6GufTjUK8V4KoUjEU4b_HzgC3E"
  },
  {
    id: "1cDWETzNYv04bcfKxOzFdrnYwLqHUNv9r",
    title: "Terjemah Shahih Bukhari Jilid 5",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_5.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1cDWETzNYv04bcfKxOzFdrnYwLqHUNv9r/view",
    previewUrl: "https://drive.google.com/file/d/1cDWETzNYv04bcfKxOzFdrnYwLqHUNv9r/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1cDWETzNYv04bcfKxOzFdrnYwLqHUNv9r"
  },
  {
    id: "1ln9_kSxdpk2tZ12C0iSEutXdCeYKxaHt",
    title: "Terjemah Shahih Bukhari Jilid 6",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_6.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1ln9_kSxdpk2tZ12C0iSEutXdCeYKxaHt/view",
    previewUrl: "https://drive.google.com/file/d/1ln9_kSxdpk2tZ12C0iSEutXdCeYKxaHt/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1ln9_kSxdpk2tZ12C0iSEutXdCeYKxaHt"
  },
  {
    id: "1WTyvi-1j9GDKkHfj_B3jaepTwKF7SEuC",
    title: "Terjemah Shahih Bukhari Jilid 7",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Bukhari", "Terjemah_Sahih_Bukhari_7.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1WTyvi-1j9GDKkHfj_B3jaepTwKF7SEuC/view",
    previewUrl: "https://drive.google.com/file/d/1WTyvi-1j9GDKkHfj_B3jaepTwKF7SEuC/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1WTyvi-1j9GDKkHfj_B3jaepTwKF7SEuC"
  },
  // Terjemahan Shahih Muslim (1 file gabungan)
  {
    id: "1Kb8nX4TTYNKhFWPKfFEpgxbUKwSOLzYs",
    title: "Terjemahan Shahih Muslim",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Shahih Muslim", "terjemahan shahih muslim"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1Kb8nX4TTYNKhFWPKfFEpgxbUKwSOLzYs/view",
    previewUrl: "https://drive.google.com/file/d/1Kb8nX4TTYNKhFWPKfFEpgxbUKwSOLzYs/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1Kb8nX4TTYNKhFWPKfFEpgxbUKwSOLzYs"
  },
  // Terjemahan Sunan Abu Daud (3 jilid)
  {
    id: "1dK4IjvztH6AnTxX-YTxEm6UAFGabH11n",
    title: "Sunan Abu Daud Terjemahan Jilid 1",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Abu Daud", "Sunan Abu Daud 1.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1dK4IjvztH6AnTxX-YTxEm6UAFGabH11n/view",
    previewUrl: "https://drive.google.com/file/d/1dK4IjvztH6AnTxX-YTxEm6UAFGabH11n/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1dK4IjvztH6AnTxX-YTxEm6UAFGabH11n"
  },
  {
    id: "1knZRdCoRgjBAOo4SLK6idJFgIP_dK6am",
    title: "Sunan Abu Daud Terjemahan Jilid 2",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Abu Daud", "Sunan Abu Daud 2.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1knZRdCoRgjBAOo4SLK6idJFgIP_dK6am/view",
    previewUrl: "https://drive.google.com/file/d/1knZRdCoRgjBAOo4SLK6idJFgIP_dK6am/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1knZRdCoRgjBAOo4SLK6idJFgIP_dK6am"
  },
  {
    id: "1TlXgg3f3wNaKE4pWl4accBkjB-86QBY_",
    title: "Sunan Abu Daud Terjemahan Jilid 3",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Abu Daud", "Sunan Abu Daud 3.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1TlXgg3f3wNaKE4pWl4accBkjB-86QBY_/view",
    previewUrl: "https://drive.google.com/file/d/1TlXgg3f3wNaKE4pWl4accBkjB-86QBY_/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1TlXgg3f3wNaKE4pWl4accBkjB-86QBY_"
  },
  // Terjemahan Sunan An-Nasa'i (3 jilid)
  {
    id: "1VsvcYP0PQ69FVb67-y6PQOFFmJNZtSTV",
    title: "Sunan An-Nasa'i Terjemahan Jilid 1",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan An Nasai", "Sunan an-Nasa'i Jilid 1.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1VsvcYP0PQ69FVb67-y6PQOFFmJNZtSTV/view",
    previewUrl: "https://drive.google.com/file/d/1VsvcYP0PQ69FVb67-y6PQOFFmJNZtSTV/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1VsvcYP0PQ69FVb67-y6PQOFFmJNZtSTV"
  },
  {
    id: "10yBIw63_7gqrA_c2iFjCmOlJevPykJTC",
    title: "Sunan An-Nasa'i Terjemahan Jilid 2",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan An Nasai", "Sunan an-Nasa'i Jilid 2.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/10yBIw63_7gqrA_c2iFjCmOlJevPykJTC/view",
    previewUrl: "https://drive.google.com/file/d/10yBIw63_7gqrA_c2iFjCmOlJevPykJTC/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=10yBIw63_7gqrA_c2iFjCmOlJevPykJTC"
  },
  {
    id: "14ayCGMFc3EJ4N3XKyFk0H5JGvS_QGKyG",
    title: "Sunan An-Nasa'i Terjemahan Jilid 3",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan An Nasai", "Sunan an-Nasa'i Jilid 3.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/14ayCGMFc3EJ4N3XKyFk0H5JGvS_QGKyG/view",
    previewUrl: "https://drive.google.com/file/d/14ayCGMFc3EJ4N3XKyFk0H5JGvS_QGKyG/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=14ayCGMFc3EJ4N3XKyFk0H5JGvS_QGKyG"
  },
  // Terjemahan Sunan Ibnu Majah (3 jilid)
  {
    id: "1flk94KRMPaNTN-f8ObQetR9mp-M0OXyf",
    title: "Sunan Ibnu Majah Terjemahan Jilid 1",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Ibnu Majah", "Sunan Ibnu Majah 1.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1flk94KRMPaNTN-f8ObQetR9mp-M0OXyf/view",
    previewUrl: "https://drive.google.com/file/d/1flk94KRMPaNTN-f8ObQetR9mp-M0OXyf/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1flk94KRMPaNTN-f8ObQetR9mp-M0OXyf"
  },
  {
    id: "1lOhZE6us4gA2c8Azp5K3eByFU-skv4_W",
    title: "Sunan Ibnu Majah Terjemahan Jilid 2",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Ibnu Majah", "Sunan Ibnu Majah 2.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1lOhZE6us4gA2c8Azp5K3eByFU-skv4_W/view",
    previewUrl: "https://drive.google.com/file/d/1lOhZE6us4gA2c8Azp5K3eByFU-skv4_W/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1lOhZE6us4gA2c8Azp5K3eByFU-skv4_W"
  },
  {
    id: "1DA7o0579oNOYrkUdOwP1fJzlJ6AYHWaa",
    title: "Sunan Ibnu Majah Terjemahan Jilid 3",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Ibnu Majah", "Sunan Ibnu Majah 3.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1DA7o0579oNOYrkUdOwP1fJzlJ6AYHWaa/view",
    previewUrl: "https://drive.google.com/file/d/1DA7o0579oNOYrkUdOwP1fJzlJ6AYHWaa/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1DA7o0579oNOYrkUdOwP1fJzlJ6AYHWaa"
  },
  // Terjemahan Sunan At-Tirmidzi (3 jilid)
  {
    id: "1l6Pzl3SEYwdymEXHJ5Cbqcx2CsayeaZ2",
    title: "Sunan At-Tirmidzi Terjemahan Jilid 1",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Tirmidzi", "sunan-tirmidzi-1.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1l6Pzl3SEYwdymEXHJ5Cbqcx2CsayeaZ2/view",
    previewUrl: "https://drive.google.com/file/d/1l6Pzl3SEYwdymEXHJ5Cbqcx2CsayeaZ2/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1l6Pzl3SEYwdymEXHJ5Cbqcx2CsayeaZ2"
  },
  {
    id: "19AYoJ-k1bEkwSEUWcy9Ak6qR4EUvTTx9",
    title: "Sunan At-Tirmidzi Terjemahan Jilid 2",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Tirmidzi", "sunan-tirmidzi-2.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/19AYoJ-k1bEkwSEUWcy9Ak6qR4EUvTTx9/view",
    previewUrl: "https://drive.google.com/file/d/19AYoJ-k1bEkwSEUWcy9Ak6qR4EUvTTx9/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=19AYoJ-k1bEkwSEUWcy9Ak6qR4EUvTTx9"
  },
  {
    id: "1z0tRNZZzLKjpGorqnxhxWfDsWSOnZlv4",
    title: "Sunan At-Tirmidzi Terjemahan Jilid 3",
    category: "Terjemahan Hadis",
    language: "id",
    format: "pdf",
    path: ["Kitap Hadits", "Terjemahan Sunan Tirmidzi", "sunan-tirmidzi-3.pdf"],
    subjectId: "hadis",
    curationStatus: "classified",
    sourceUrl: "https://drive.google.com/file/d/1z0tRNZZzLKjpGorqnxhxWfDsWSOnZlv4/view",
    previewUrl: "https://drive.google.com/file/d/1z0tRNZZzLKjpGorqnxhxWfDsWSOnZlv4/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=1z0tRNZZzLKjpGorqnxhxWfDsWSOnZlv4"
  }
];

// Load existing books
const existing = JSON.parse(readFileSync(booksPath, 'utf8'));
const existingIds = new Set(existing.map(b => b.id));

// Filter out duplicates
const toAdd = newBooks.filter(b => !existingIds.has(b.id));
console.log(`Adding ${toAdd.length} new books (${newBooks.length - toAdd.length} already exist)`);

if (toAdd.length === 0) {
  console.log('Nothing to add.');
  process.exit(0);
}

// Append new books
const allBooks = [...existing, ...toAdd];

// Write with proper UTF-8 encoding
writeFileSync(booksPath, JSON.stringify(allBooks, null, 2), 'utf8');
console.log(`Done! Total books: ${allBooks.length}`);
console.log('New books added:');
toAdd.forEach(b => console.log(`  - ${b.title} (${b.id})`));
