# free-llm-apis (skill lintas-AI)

Skill untuk menemukan, membandingkan, mengonfigurasi, dan mengetes **API LLM dengan free tier permanen**. Datanya berasal dari daftar komunitas [mnfst/awesome-free-llm-apis](https://github.com/mnfst/awesome-free-llm-apis) (CC0), disimpan sebagai snapshot lokal yang bisa di-refresh sendiri.

Format yang dipakai adalah folder berisi `SKILL.md` (standar Agent Skills), yang kini dibaca langsung oleh banyak agen. Untuk chat biasa tanpa dukungan skill, ada prompt mandiri.

## Isi paket

```
free-llm-apis/
├── SKILL.md                    # instruksi untuk agen (wajib)
├── install.py                  # installer lintas-platform
├── data/providers.json         # data terstruktur (provider, model, limit, catatan)
├── data/README.snapshot.md     # README asli yang jadi sumber
├── references/providers.md     # referensi yang mudah dibaca manusia
├── scripts/freellm.py          # CLI: list, models, show, snippet, test, update
├── scripts/build_data.py       # membangun ulang data dari README
├── adapters/universal-prompt.md# prompt mandiri untuk chat tanpa dukungan skill
└── NOTICE.md                   # atribusi sumber data
```

## Cara instal

### A. Claude.ai (aplikasi web/desktop)

Unggah `free-llm-apis.zip` lewat menu Skills di pengaturan (biasanya Settings → Capabilities → Skills; nama menu bisa berbeda antarversi). Zip sudah berisi folder `free-llm-apis/` di level paling atas, sesuai syarat unggahan. Ketersediaan fitur Skills tergantung paket akunmu. Kalau menu itu tidak ada, pakai jalur D.

### B. Agen CLI/IDE (otomatis dengan installer)

Ekstrak zip, masuk ke folder hasil ekstrak, lalu:

```bash
python3 install.py --list                          # lihat agen & path yang didukung
python3 install.py --agents claude,codex,gemini    # instal level pengguna (global)
python3 install.py --agents all --scope project --project .   # instal ke satu proyek
python3 install.py --agents claude --dry-run       # pratinjau saja
python3 install.py --agents claude --uninstall     # hapus lagi
```

Di Windows gunakan `py install.py ...` bila `python3` tidak dikenali. Installer tidak menimpa apa pun tanpa `--force`, dan menolak menghapus folder yang bukan skill ini.

### C. Salin manual

Salin seluruh folder `free-llm-apis/` ke salah satu path di bawah, lalu restart agennya. Path diambil dari tabel agen di [vercel-labs/skills](https://mintlify.com/vercel-labs/skills/guides/supported-agents); alat-alat ini cepat berubah, jadi jika tidak terdeteksi, cek dokumentasi alat tersebut.

| Agen | Level pengguna | Level proyek |
|---|---|---|
| Claude Code | `~/.claude/skills/` | `.claude/skills/` |
| Codex | `~/.codex/skills/` | `.agents/skills/` |
| Gemini CLI | `~/.gemini/skills/` | `.agents/skills/` |
| Cursor | `~/.cursor/skills/` | `.agents/skills/` |
| GitHub Copilot | `~/.copilot/skills/` | `.agents/skills/` |
| Cline | `~/.agents/skills/` | `.agents/skills/` |
| OpenCode | `~/.config/opencode/skills/` | `.agents/skills/` |
| Amp / universal | `~/.config/agents/skills/` | `.agents/skills/` |
| Windsurf | `~/.codeium/windsurf/skills/` | `.windsurf/skills/` |
| Antigravity | `~/.gemini/antigravity/skills/` | `.agent/skills/` |
| Roo Code | `~/.roo/skills/` | `.roo/skills/` |
| Goose | `~/.config/goose/skills/` | `.goose/skills/` |
| Continue | `~/.continue/skills/` | `.continue/skills/` |
| Kilo Code | `~/.kilocode/skills/` | `.kilocode/skills/` |
| Kiro | `~/.kiro/skills/` | `.kiro/skills/` |

### D. Chat biasa tanpa dukungan skill (ChatGPT, Gemini, Mistral, dsb.)

Tempel isi `adapters/universal-prompt.md` sebagai instruksi sistem: Custom GPT, Gem, Project, atau pesan pertama. Isinya mandiri (aturan + data semua provider), tetapi tidak bisa menjalankan skrip, jadi tidak ada `update` atau `test`. Datanya tetap snapshot, jadi sebut tanggalnya saat menjawab.

## Cara pakai

Cukup minta dengan bahasa biasa:

- "Provider API LLM gratis mana yang tanpa kartu kredit dan bisa membaca gambar?"
- "Buatkan kode Python untuk Groq."
- "Bandingkan Groq, OpenRouter, dan Cloudflare untuk proyek hobi."
- "Tes apakah key Gemini saya jalan." (key harus sudah ada di environment variable)

Langsung dari terminal (tanpa agen):

```bash
python3 scripts/freellm.py list --tag no-credit-card --no-tag china-based
python3 scripts/freellm.py models -s qwen
python3 scripts/freellm.py show groq
python3 scripts/freellm.py snippet groq --lang python
GROQ_API_KEY=... python3 scripts/freellm.py test groq
python3 scripts/freellm.py update          # ambil data terbaru dari GitHub
```

## Menjaga data tetap segar

Free tier berubah cepat: dalam satu hari saja saat paket ini dibuat, README sumber sudah menambah satu provider dan menghapus beberapa model. Jalankan `python3 scripts/freellm.py update` sebelum mengandalkan daftar ini. Perintah itu menampilkan apa yang berubah dan menolak menimpa data jika format sumber rusak. Jika jaringanmu memblokir GitHub, simpan README sumber ke `data/README.snapshot.md` lalu jalankan `python3 scripts/build_data.py`.

## Batasan yang perlu diketahui

- Data adalah salinan komunitas pada satu titik waktu, bukan jaminan dari provider. Selalu cek limit di halaman provider.
- Tag seperti `may-log-prompts` dan `no-credit-card` diturunkan dari kata-kata di README secara heuristik, bukan data resmi.
- Beberapa free tier boleh merekam prompt atau hanya untuk uji coba. Jangan kirim data pribadi atau rahasia.
- Skill ini tidak menyimpan atau meminta API key. Semua contoh membaca key dari environment variable.
