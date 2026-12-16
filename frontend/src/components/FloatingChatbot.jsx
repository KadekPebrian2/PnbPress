import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';

const SESSION_STORAGE_KEY = 'pnb_press_chat_session';

const INITIAL_MESSAGE = {
  role: 'assistant',
  isMe: false,
  text: 'Halo! Saya Asisten Virtual PNB Press.\n\nAda yang bisa saya bantu seputar alur penerbitan buku, syarat naskah, MoU, ISBN, atau katalog kami?'
};

// Fallback Knowledge Base + Guardrails sisi klien bila server backend offline
const OFFLINE_KB = [
  [
    /\b(halo|hai|hi|selamat\s*(pagi|siang|sore|malam)|om\s*swastiastu)\b/i,
    'Halo! Saya Asisten Virtual PNB Press Politeknik Negeri Bali.\n\nSilakan pilih topik atau tanyakan seputar:\n• Syarat & pengajuan naskah baru\n• Alur 8 tahapan penerbitan buku\n• Dokumen MoU, revisi draft, & pengurusan ISBN\n• Pembelian buku melalui Katalog PNB Press'
  ],
  [
    /\bmou\b.*\bisbn\b|\bisbn\b.*\bmou\b/i,
    'Berikut ketentuan dokumen MoU dan pengurusan ISBN di PNB Press:\n\n• Proses MoU:\n  1. Unduh template MoU pada tab "Dokumen MoU" setelah lolos verifikasi awal Admin.\n  2. Tandatangani secara basah atau TTE, lalu unggah kembali dalam format PDF.\n\n• Proses Pengajuan ISBN:\n  1. Setujui (ACC) draft layout & cover, lalu unggah bukti transfer administrasi Rp 1.500.000.\n  2. Buku langsung tayang di Katalog Publik sebagai Pra-ISBN hingga nomor ISBN resmi Perpusnas RI terbit.'
  ],
  [
    /\b(co-author|tim|anggota|bersama|penulis\s*pendamping)\b/i,
    'Ketentuan akun untuk Penulis Pendamping (Co-Author):\n\n• Tidak wajib memiliki akun di web PNB Press.\n• Hanya Penulis Utama (koresponden) yang wajib mendaftar akun dan mengunggah naskah.\n• Pada form Pengajuan Naskah, pilih opsi "Penulis Tim / Bersama" lalu isikan biodata anggota tim langsung pada formulir.'
  ],
  [
    /\b(mou|perjanjian|tandatangan|tte)\b/i,
    'Waktu dan alur penyelesaian dokumen Perjanjian Kerjasama (MoU):\n\n1. Dokumen MoU dapat diunduh setelah naskah lolos verifikasi awal dari Admin PNB Press.\n2. Buka tab "Dokumen MoU" di Dashboard Penulis dan unduh template MoU resmi.\n3. Tandatangani (basah atau TTE), lalu unggah kembali dalam format PDF.'
  ],
  [
    /\b(isbn|pra-isbn|perpusnas|katalog|tayang)\b/i,
    'Waktu penayangan buku di Katalog Publik PNB Press:\n\n1. Buku mulai tayang di Katalog Publik dengan status "Pra-ISBN" setelah bukti pembayaran administrasi divalidasi Admin.\n2. Setelah nomor ISBN resmi terbit dari Perpusnas RI dan diinput ke sistem, status diperbarui menjadi "Selesai / Siap Terbit".'
  ],
  [
    /\b(biaya|bayar|pembayaran|administrasi|transfer|rekening|blu|1\.?500)\b/i,
    'Rincian biaya administrasi penerbitan dan mekanismenya:\n\n• Nominal Biaya: Rp 1.500.000 (paket standar penerbitan vokasi).\n• Waktu Pembayaran: Dilakukan setelah Anda menekan tombol ACC pada draft layout & cover.\n• Rekening Tujuan: BLU Politeknik Negeri Bali (Bank BPD Bali / BNI 012-02-04-12345-6).\n• Konfirmasi: Unggah bukti transfer pada menu "Administrasi & Bayar".'
  ],
  [
    /\b(draft|draf|revisi|acc|layout|cover|sampul)\b/i,
    'Alur peninjauan Draft Layout & Cover:\n\n1. Tim Produksi menyelesaikan layout & desain sampul, lalu sistem mengirim notifikasi email resmi atas nama PNB Press.\n2. Tinjau hasilnya di menu "Tinjauan Draft".\n3. Pilih "Ajukan Catatan Revisi" bila perlu perbaikan, atau klik "ACC" untuk lanjut ke tahap pembayaran administrasi.'
  ],
  [
    /\b(beli|wa|whatsapp|pesan)\b/i,
    'Cara memesan buku ber-ISBN di Katalog PNB Press:\n\n1. Buka halaman Katalog Buku Publik (tanpa perlu login).\n2. Klik buku yang diminati untuk membaca sinopsis dan harga.\n3. Tekan tombol "Beli via WA" untuk terhubung ke WhatsApp dengan format pesan otomatis (Kode Referensi & Judul Buku).'
  ],
  [
    /\b(ai|fuzzy|sugeno|nlp|plagiasi|kemiripan|tfidf|cek\s*naskah)\b/i,
    'Modul AI Cek Naskah PNB Press bekerja otomatis saat naskah diunggah melalui 4 tahap:\n\n1. Ekstraksi dokumen PDF/DOCX dan penghitungan jumlah halaman.\n2. Pemindaian kelengkapan 6 struktur standar buku.\n3. Pengukuran kemiripan teks internal menggunakan TF-IDF & Cosine Similarity (Sastrawi).\n4. Penilaian kelayakan akhir (0–100) dengan Logika Fuzzy Sugeno Orde Nol (90: Lolos, 60: Cek Manual/Revisi Minor, 30: Tidak Memenuhi Standar).'
  ],
  [
    /\b(kontak|alamat|email|lokasi|sekretariat)\b/i,
    'Kontak & Sekretariat Redaksi PNB Press:\n\n• Alamat: Gedung P3M, Kampus Politeknik Negeri Bali, Bukit Jimbaran, Bali - 80364\n• Email Resmi: press@pnb.ac.id\n• Jam Layanan: Senin–Jumat, 08.00–16.00 WITA'
  ],
  [
    /\b(alur|tahap|tahapan|status|langkah|proses\s*terbit|menerbitkan)\b/i,
    'Alur penerbitan buku di PNB Press terdiri dari 8 tahapan:\n\n1. Menunggu Pengecekan Awal (Skrining AI & Admin)\n2. Menunggu MoU Penulis\n3. MoU Diterima & Review Produksi\n4. Menunggu Feedback Penulis (Draft Layout & Cover)\n5. Revisi Draft (bila diperlukan)\n6. Menunggu Pembayaran Administrasi (setelah ACC)\n7. Proses Pengajuan ISBN & Tayang Katalog Pra-ISBN\n8. Selesai / Siap Terbit ber-ISBN resmi Perpusnas RI'
  ],
  [
    /\b(syarat|struktur|komponen|format|docx|pdf|halaman|naskah|ajukan)\b/i,
    'Berikut syarat dan cara pengajuan naskah baru di PNB Press:\n\n• Menu Pengajuan: Klik "Ajukan Naskah Baru" di Dashboard Penulis.\n• Format & Ukuran: File .docx atau .pdf (maksimal 50 MB).\n• Wajib memuat 6 struktur standar buku:\n  1. Halaman Judul\n  2. Kata Pengantar\n  3. Daftar Isi\n  4. Bab / Isi Utama\n  5. Daftar Pustaka\n  6. Profil Penulis\n\nModul AI kami akan mengecek kelayakan awal naskah secara otomatis.'
  ]
];

const DOMAIN_REGEX = /\b(pnb|press|buku|naskah|terbit|menerbitkan|penerbit|penerbitan|isbn|pra-isbn|mou|draft|draf|revisi|acc|katalog|penulis|co-author|author|admin|direktur|jurusan|vokasi|politeknik|bali|bayar|pembayaran|biaya|transfer|rekening|blu|ai|fuzzy|sugeno|nlp|plagiasi|kemiripan|beli|wa|whatsapp|login|daftar|register|akun|layout|cover|sampul|sinopsis|dokumen|pdf|docx|kontak|alamat|email|panduan|faq|halo|hai|hi|makasih|terima\s*kasih)\b/i;

function getOfflineGuardrailReply(query) {
  for (const [pattern, reply] of OFFLINE_KB) {
    if (pattern.test(query)) return reply;
  }
  if (!DOMAIN_REGEX.test(query)) {
    return 'Maaf, saya adalah Asisten Virtual khusus PNB Press Politeknik Negeri Bali.\n\nSaya hanya dapat membantu menjawab pertanyaan seputar:\n• Syarat & pengajuan naskah buku\n• Alur 8 tahapan penerbitan & dokumen MoU\n• Pengecekan AI, revisi draft, pembayaran, & pengurusan ISBN\n• Pembelian buku di Katalog PNB Press';
  }
  return 'Untuk informasi spesifik terkait layanan PNB Press tersebut, silakan cek menu Panduan & FAQ atau hubungi Sekretariat PNB Press melalui email press@pnb.ac.id.';
}

export default function FloatingChatbot({ modeLabel = 'Tanya seputar alur penerbitan & katalog' }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Abaikan error sessionStorage
    }
    return [INITIAL_MESSAGE];
  });
  const [isTyping, setIsTyping] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const chatMessagesRef = useRef(null);
  const chatInputRef = useRef(null);

  // Simpan riwayat sementara pada sessionStorage (FR-16: tanpa disimpan di server DB)
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(chatMessages.slice(-30)));
    } catch {
      // Abaikan error quota sessionStorage
    }
  }, [chatMessages]);

  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [chatMessages, isTyping, chatOpen]);

  const ask = async (presetQuery) => {
    const query = (presetQuery || chatInput).trim();
    if (!query || isTyping) return;

    const userMsg = { role: 'user', isMe: true, text: query };
    const currentHistory = [...chatMessages];

    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setIsTyping(true);

    try {
      const res = await api.chatbot(query, currentHistory);
      const replyText = res?.reply || getOfflineGuardrailReply(query);
      setChatMessages((prev) => [...prev, { role: 'assistant', isMe: false, text: replyText }]);
    } catch {
      // Fallback mulus bila server backend sedang tidak aktif (mode demo frontend)
      setTimeout(() => {
        const fallbackText = getOfflineGuardrailReply(query);
        setChatMessages((prev) => [...prev, { role: 'assistant', isMe: false, text: fallbackText }]);
        setIsTyping(false);
      }, 450);
      return;
    }

    setIsTyping(false);
  };

  const handleResetSession = () => {
    setChatMessages([INITIAL_MESSAGE]);
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify([INITIAL_MESSAGE]));
    } catch {
      // ignore
    }
  };

  return (
    <>
      <button
        type="button"
        className={`pnb-fab ${chatOpen ? 'on' : ''}`}
        aria-label="Asisten Virtual PNB Press"
        onClick={() => {
          setChatOpen((o) => !o);
          setTimeout(() => chatInputRef.current?.focus(), 180);
        }}
      >
        <svg className="c" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          <path d="M9 11h.01M12 11h.01M15 11h.01" />
        </svg>
        <svg className="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>

      <div className={`pnb-cw ${chatOpen ? 'on' : ''}`} role="dialog" aria-label="Chatbot Asisten PNB Press">
        <div className="pnb-ch2">
          <div>
            <b>Asisten Virtual PNB Press</b>
            <small>{modeLabel}</small>
          </div>
          <button
            type="button"
            className="pnb-ch-reset"
            onClick={handleResetSession}
            title="Mulai ulang percakapan sesi"
          >
            Reset
          </button>
        </div>

        <div className="pnb-cm" ref={chatMessagesRef}>
          {chatMessages.map((m, i) => (
            <div
              key={i}
              className={`pnb-m ${m.isMe ? 'me' : 'bot'}`}
              style={{ whiteSpace: 'pre-line' }}
            >
              {m.text}
            </div>
          ))}
          {isTyping && (
            <div className="pnb-m bot pnb-ty">
              <i /><i /><i />
            </div>
          )}
        </div>

        <div className="pnb-chips">
          {['Alur 8 tahap', 'Syarat naskah', 'Proses MoU & ISBN', 'Beli via WA'].map((chip) => (
            <button key={chip} type="button" onClick={() => ask(chip)}>
              {chip}
            </button>
          ))}
        </div>

        <form
          className="pnb-cf"
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <input
            ref={chatInputRef}
            maxLength={1000}
            placeholder="Tulis pertanyaan seputar PNB Press..."
            autoComplete="off"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
          />
          <button type="submit" aria-label="Kirim pertanyaan" disabled={isTyping}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </form>
      </div>
    </>
  );
}