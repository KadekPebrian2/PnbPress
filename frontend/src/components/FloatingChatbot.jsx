import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';

const SESSION_STORAGE_KEY = 'pnb_press_chat_session';

const INITIAL_MESSAGE = {
  role: 'assistant',
  isMe: false,
  text: 'Halo! Saya Asisten Virtual PNB Press. Ada yang bisa saya bantu seputar alur penerbitan buku, syarat naskah, MoU, ISBN, atau katalog kami?'
};

// Fallback Knowledge Base + Guardrails sisi klien bila server backend offline
const OFFLINE_KB = [
  [/\b(halo|hai|hi|selamat\s*(pagi|siang|sore|malam)|om\s*swastiastu)\b/i, 'Halo! Ada yang bisa saya bantu seputar penerbitan buku atau katalog digital di PNB Press Politeknik Negeri Bali?'],
  [/\b(co-author|tim|anggota|bersama)\b/i, 'Jika memilih "Penulis Tim / Bersama", Anda dapat menambahkan biodata anggota tim langsung pada form tanpa mengharuskan anggota tim mendaftar akun PNB Press.'],
  [/\b(mou|perjanjian|tandatangan|tte)\b/i, 'Setelah naskah lolos verifikasi awal, unduh template MoU di menu Dokumen MoU, tandatangani (basah/TTE), lalu unggah kembali berkas PDF bertanda tangan ke sistem.'],
  [/\b(isbn|pra-isbn|perpusnas|katalog)\b/i, 'Setelah pembayaran divalidasi Admin, buku berstatus "Proses Pengajuan ISBN" dan dapat langsung tayang di Katalog Publik (Pra-ISBN) hingga nomor ISBN resmi Perpusnas RI diterbitkan.'],
  [/\b(biaya|bayar|pembayaran|administrasi|transfer|rekening|blu|1\.?500)\b/i, 'Biaya administrasi paket standar sebesar Rp 1.500.000 ditransfer ke rekening resmi BLU Politeknik Negeri Bali (Bank BPD Bali / BNI 012-02-04-12345-6) setelah draft di-ACC, lalu unggah bukti bayar di menu Administrasi & Bayar.'],
  [/\b(draft|draf|revisi|acc|layout|cover|sampul)\b/i, 'Jika draf layout dan cover selesai diproses, Anda menerima email notifikasi atas nama PNB Press. Tinjau draf di menu Tinjauan Draft untuk mengajukan revisi atau menekan tombol ACC.'],
  [/\b(beli|wa|whatsapp|pesan)\b/i, 'Untuk membeli buku di Katalog Publik, klik kartu buku yang diminati lalu tekan "Beli via WA". Pesan otomatis berisi Kode Referensi dan Judul Buku akan langsung dibuat.'],
  [/\b(ai|fuzzy|sugeno|nlp|plagiasi|kemiripan|tfidf|cek\s*naskah)\b/i, 'Modul AI Cek Naskah menghitung jumlah halaman, memeriksa kelengkapan 6 struktur buku, mengukur kemiripan internal (Sastrawi + TF-IDF Cosine Similarity), dan menghitung skor kelayakan (0–100) dengan Logika Fuzzy Sugeno Orde Nol.'],
  [/\b(kontak|alamat|email|lokasi|sekretariat)\b/i, 'Sekretariat PNB Press berada di Gedung P3M, Kampus Politeknik Negeri Bali, Bukit Jimbaran, Bali - 80364. Email: press@pnb.ac.id.'],
  [/\b(alur|tahap|tahapan|status|langkah|proses\s*terbit|menerbitkan)\b/i, 'Alur penerbitan PNB Press terbagi 8 tahap: (1) Pengecekan Awal AI & Admin, (2) Unggah/TTD MoU, (3) Antrean Produksi, (4) Review Draft Layout & Cover, (5) Revisi Draft bila perlu, (6) Pembayaran Administrasi pasca-ACC, (7) Pengajuan ISBN & Tayang Pra-ISBN, dan (8) Selesai / Siap Terbit ber-ISBN resmi.'],
  [/\b(syarat|struktur|komponen|format|docx|pdf|halaman|naskah|ajukan)\b/i, 'Klik "Ajukan Naskah Baru" di Dashboard Penulis. Unggah naskah (.docx/.pdf maks. 50 MB) yang memuat 6 struktur standar buku (Halaman Judul, Kata Pengantar, Daftar Isi, Bab/Isi Utama, Daftar Pustaka, Profil Penulis). Modul AI kami akan mengecek kelayakan awal secara otomatis.']
];

const DOMAIN_REGEX = /\b(pnb|press|buku|naskah|terbit|menerbitkan|penerbit|penerbitan|isbn|pra-isbn|mou|draft|draf|revisi|acc|katalog|penulis|co-author|author|admin|direktur|jurusan|vokasi|politeknik|bali|bayar|pembayaran|biaya|transfer|rekening|blu|ai|fuzzy|sugeno|nlp|plagiasi|kemiripan|beli|wa|whatsapp|login|daftar|register|akun|layout|cover|sampul|sinopsis|dokumen|pdf|docx|kontak|alamat|email|panduan|faq|halo|hai|hi|makasih|terima\s*kasih)\b/i;

function getOfflineGuardrailReply(query) {
  for (const [pattern, reply] of OFFLINE_KB) {
    if (pattern.test(query)) return reply;
  }
  if (!DOMAIN_REGEX.test(query)) {
    return 'Maaf, saya adalah Asisten Virtual khusus PNB Press Politeknik Negeri Bali. Saya hanya dapat menjawab pertanyaan seputar layanan penerbitan buku, alur pengajuan naskah, MoU, ISBN, dan katalog PNB Press.';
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
            <div key={i} className={`pnb-m ${m.isMe ? 'me' : 'bot'}`}>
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
