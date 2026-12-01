import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useAuth, ROLES } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import '../../styles/author-landing.css';
import PnbEmblem from '../PnbEmblem';
import { JURUSAN_LIST } from '../../data/masterData';

const KB = [
  [/halo|hai|hi\b/, "Halo! Ada yang bisa saya bantu seputar penerbitan buku di PNB Press?"],
  [/isbn/, "PNB Press membantu pengurusan ISBN sesuai standar bibliografi Perpusnas RI. Ajukan naskah lebih dulu, lalu tim editorial dan mitra akan memprosesnya."],
  [/naskah|ajukan|terbit/, "Klik tombol 'Ajukan Naskah Baru', isi formulir dan anggota tim jika ada, lalu sistem AI kami akan melakukan pengecekan awal otomatis."],
  [/mitra|deepublish/, "PNB Press bekerjasama dengan Mitra Penerbitan & Percetakan Deepublish untuk tata letak profesional, desain sampul, dan pencetakan berkualitas tinggi."],
  [/template|panduan|docx/, "Format naskah mentah didukung dalam ekstensi .docx dan .pdf."],
  [/beli|wa|whatsapp|pesan/, "Untuk membeli buku, cukup klik tombol 'Beli via WA' pada buku yang diinginkan. Pesan otomatis berisi judul dan kode referensi buku akan langsung terisi!"],
  [/kontak|alamat|email|lokasi/, "Kampus PNB Bukit Jimbaran, Kuta Selatan, Badung, Bali - 80364. Email: press@pnb.ac.id."]
];

const FAQ_ITEMS = [
  {
    q: "Bagaimana alur 8 tahapan penerbitan buku di PNB Press?",
    a: "Alur penerbitan terbagi menjadi 8 tahapan terstruktur: (1) Menunggu Pengecekan Awal oleh AI & Admin, (2) Penandatanganan MoU resmi oleh Penulis, (3) Antrean Review & Produksi Mitra Deepublish, (4) Menunggu Feedback Penulis atas draf cover & layout, (5) Revisi Draf (jika ada catatan dari penulis), (6) Menunggu Pembayaran Administrasi setelah draft di-ACC, (7) Proses Pengajuan ISBN Perpusnas RI (+ Tayang Katalog Pra-ISBN), dan (8) Selesai / Siap Terbit ber-ISBN resmi."
  },
  {
    q: "Bagaimana cara membeli buku ber-ISBN di Katalog PNB Press?",
    a: "Pengunjung dapat menjelajahi bagian Katalog Buku di halaman ini, memilih judul buku yang diminati, lalu menekan tombol 'Beli via WA'. Sistem akan secara otomatis mengarahkan ke nomor WhatsApp resmi dengan pesan yang sudah memuat Kode Referensi Buku dan Judul Buku sehingga pesanan dapat langsung diproses oleh tim distribusi mitra."
  },
  {
    q: "Apakah penulis pendamping (Co-Author) wajib memiliki akun di web PNB Press?",
    a: "Tidak wajib. Sesuai PRD PNB Press, penulis utama dapat menambahkan anggota tim langsung melalui formulir kepenulisan tim dengan mengisi Nama, Jurusan, Kategori (Dosen/Mahasiswa/Tendik/Umum), dan NIP/NIM/NIK tanpa mengharuskan co-author memiliki akun di sistem."
  },
  {
    q: "Bagaimana cara kerja Modul AI Cek Naskah (NLP Lokal & Logika Fuzzy Sugeno)?",
    a: "Modul AI melakukan ekstraksi metadata untuk menghitung jumlah halaman, memindai kelengkapan 6 struktur standar buku terbit (Halaman Judul, Kata Pengantar, Daftar Isi, Bab/Isi Utama, Daftar Pustaka, Profil Penulis), mendeteksi kemiripan internal (TF-IDF & Cosine Similarity), serta menghitung Skor Kelayakan Akhir (0–100) menggunakan Logika Fuzzy Sugeno Orde Nol dengan aturan singleton 90 (Lolos), 60 (Revisi Minor/Cek Manual), dan 30 (Tidak Memenuhi Standar)."
  },
  {
    q: "Kapan dokumen Perjanjian Kerjasama (MoU) dapat diunduh dan ditandatangani?",
    a: "Dokumen MoU resmi akan diunggah oleh Admin PNB Press setelah naskah Anda dinyatakan lolos skrining awal. Anda dapat mengunduh berkas template MoU di Portal Penulis, menandatanganinya secara basah atau elektronik (TTE), kemudian mengunggah kembali dokumen bertanda tangan ke sistem."
  },
  {
    q: "Kapan buku saya akan mulai tayang di Katalog Publik PNB Press?",
    a: "Sesuai ketentuan FR-11 pada PRD, saat naskah berada pada status 'Proses Pengajuan ISBN' dan bukti pembayaran biaya administrasi telah diverifikasi oleh Admin, buku dapat langsung ditayangkan di Web Katalog Publik dalam status Pra-ISBN sembari menunggu nomor ISBN resmi terbit dari Perpusnas RI."
  },
  {
    q: "Berapa biaya administrasi penerbitan dan bagaimana mekanismenya?",
    a: "Biaya administrasi paket penerbitan vokasi standar sebesar Rp 1.500.000 dibayarkan setelah penulis menyetujui (ACC) draf layout dan cover. Pembayaran dilakukan via transfer bank ke rekening resmi BLU Politeknik Negeri Bali (Bank BPD Bali / BNI), lalu bukti transfer diunggah melalui Portal Penulis untuk diverifikasi Admin PNB Press."
  }
];

export default function AuthorLanding() {
  const { login, setViewPublicLanding, currentUser, showToast } = useAuth();
  const { manuscripts } = useManuscripts();

  const [activeCategory, setActiveCategory] = useState(null);
  const [activeJurusan, setActiveJurusan] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);
  const [openFaqIndex, setOpenFaqIndex] = useState(null); // Accordion tertutup secara default saat awal dimuat

  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Chatbot state
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { text: "Halo! Saya asisten cerdas PNB Press. Ada yang bisa saya bantu seputar katalog atau alur penerbitan?", isMe: false }
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const chatMessagesRef = useRef(null);
  const chatInputRef = useRef(null);

  const categories = [
    "Semua Kategori",
    "Buku Ajar",
    "Buku Referensi",
    "Monograf",
    "Buku Umum"
  ];

  // Books for public catalog (FR-11: published books or pra-ISBN published)
  const catalogBooks = useMemo(() => {
    return manuscripts.filter((m) => m.is_published || m.status === 'Selesai / Siap Terbit');
  }, [manuscripts]);

  const filteredBooks = useMemo(() => {
    return catalogBooks.filter((b) => {
      const matchCat = !activeCategory || activeCategory === 'Semua Kategori' || b.kategori_buku === activeCategory;
      const matchJur = activeJurusan === 'Semua' || String(b.id_jurusan) === String(activeJurusan);
      const matchQ =
        !searchQuery ||
        b.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.nama_penulis_utama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.isbn && b.isbn.toLowerCase().includes(searchQuery.toLowerCase())) ||
        b.kode_referensi.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchJur && matchQ;
    });
  }, [catalogBooks, activeCategory, activeJurusan, searchQuery]);

  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 10);
      let k = 0;
      ['visi', 'katalog', 'faq'].forEach((id, n) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < 140) k = n + 1;
      });
      setActiveNav(k);
    };
    window.addEventListener('scroll', onScroll);

    const onClick = () => {
      setAccountOpen(false);
      setMobileMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAccountOpen(false);
        setMobileMenuOpen(false);
        setSelectedBook(null);
      }
    };
    const onResize = () => {
      if (window.innerWidth > 767) setMobileMenuOpen(false);
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Scroll Reveal Animations via IntersectionObserver
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -20px 0px'
      }
    );

    const elements = document.querySelectorAll('.landing-shell .rv');
    elements.forEach((el) => observer.observe(el));

    return () => {
      elements.forEach((el) => observer.unobserve(el));
      observer.disconnect();
    };
  }, [filteredBooks]);

  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [chatMessages, isTyping]);

  const ask = (q) => {
    const query = (q || chatInput).trim();
    if (!query) return;
    setChatMessages((prev) => [...prev, { text: query, isMe: true }]);
    setChatInput('');
    setIsTyping(true);

    setTimeout(() => {
      const lower = query.toLowerCase();
      let answer = "Terima kasih atas pertanyaan Anda. Untuk informasi lebih mendalam mengenai penerbitan atau pemesanan buku, silakan hubungi Sekretariat PNB Press melalui email press@pnb.ac.id atau tekan tombol Beli via WA pada katalog kami.";
      for (const [pattern, reply] of KB) {
        if (pattern.test(lower)) {
          answer = reply;
          break;
        }
      }
      setIsTyping(false);
      setChatMessages((prev) => [...prev, { text: answer, isMe: false }]);
    }, 600);
  };

  // WhatsApp Buy Link Generator (FR-13)
  const getWhatsAppBuyLink = (book) => {
    const waNumber = '6281234567890'; // Nomor CS / Mitra
    const textMsg = `Halo PNB Press, saya tertarik membeli buku "${book.judul}" dengan Kode Referensi: ${book.kode_referensi} ${book.isbn ? `(ISBN: ${book.isbn})` : ''} seharga Rp ${(book.harga || 85000).toLocaleString('id-ID')}. Mohon informasi ketersediaan stok dan cara pemesanannya.`;
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(textMsg)}`;
  };

  return (
    <div className="landing-shell" id="top">
      {/* Top Header */}
      <header className={`ln-hd ${scrolled ? 'sc' : ''}`}>
        <div className="wrap">
          <a
            className="brand"
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <img
              src="/pnb-press-logo.jpg"
              alt="PNB Press - Politeknik Negeri Bali"
              className="brand-logo"
            />
          </a>

          <nav className={mobileMenuOpen ? 'open' : ''} id="nav">
            <a href="#top" className={activeNav === 0 ? 'on' : ''}>Beranda</a>
            <a href="#visi" className={activeNav === 1 ? 'on' : ''}>Visi &amp; Misi</a>
            <a href="#katalog" className={activeNav === 2 ? 'on' : ''}>Katalog Buku</a>
            <a href="#faq" className={activeNav === 3 ? 'on' : ''}>Bantuan</a>
          </nav>

          <div className="rt">
            <div className="sr">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
              </svg>
              <input
                id="q"
                type="search"
                placeholder="Cari judul, ISBN, penulis..."
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) {
                    document.getElementById('katalog')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
              />
            </div>

            <div className={`ap ${accountOpen ? 'open' : ''}`} id="ap">
              <button
                className="acc"
                aria-label="Menu akun"
                onClick={(e) => {
                  e.stopPropagation();
                  setAccountOpen(!accountOpen);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
                </svg>
              </button>
              <div className="dd" onClick={(e) => e.stopPropagation()}>
                {currentUser && (
                  <button onClick={() => setViewPublicLanding(false)}>
                    <span>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
                    </span>
                    Kembali ke {currentUser.roleLabel}
                  </button>
                )}
                <button onClick={() => login(ROLES.PENULIS)}>
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
                  </span>
                  Portal Penulis (Dosen/Umum)
                </button>
                <button onClick={() => login(ROLES.ADMIN)}>
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  </span>
                  Portal Admin PNB Press
                </button>
                <button onClick={() => login(ROLES.MITRA)}>
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                  </span>
                  Portal Mitra (Deepublish)
                </button>
                <button onClick={() => login(ROLES.DIREKTUR)}>
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                  </span>
                  Dashboard Direktur
                </button>
                <button onClick={() => setViewPublicLanding(false)}>
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </span>
                  Halaman Login Utama
                </button>
              </div>
            </div>

            <button
              className={`mbtn ${mobileMenuOpen ? 'on' : ''}`}
              id="mb"
              aria-label="Menu"
              onClick={(e) => {
                e.stopPropagation();
                setMobileMenuOpen(!mobileMenuOpen);
              }}
            >
              <i /><i /><i />
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <div className="hero">
        <div className="wrap">
          <h1>Penerbitan Buku Vokasi &amp; Katalog Digital Politeknik Negeri Bali</h1>
          <p>
            Platform resmi penerbitan buku ajar, monograf, dan referensi berstandar Perpusnas RI.
            Terintegrasi dengan evaluasi otomatis berbasis AI, mitra percetakan Deepublish, dan kemudahan pembelian langsung via WhatsApp.
          </p>
          <div>
            <a
              className="btn g"
              href="#ajukan"
              onClick={(e) => {
                e.preventDefault();
                login(ROLES.PENULIS);
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
              Ajukan Naskah Baru
            </a>{' '}
            <a className="btn" href="#katalog">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
              Jelajahi Katalog Buku
            </a>
          </div>
        </div>
      </div>

      {/* Visi & Misi */}
      <section id="visi">
        <div className="wrap">
          <div className="head rv">
            <div>
              <div className="eyebrow">Visi &amp; Misi Institusi</div>
              <h2>Komitmen Mutu Penerbitan PNB Press</h2>
            </div>
            <p>
              Mewujudkan hilirisasi kepakaran civitas akademika dan penulis publik melalui karya buku bermutu tinggi ber-ISBN resmi.
            </p>
          </div>

          <div className="grid2">
            <div className="card rv" style={{ textAlign: 'left', padding: '30px' }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                <span className="pill">Visi Utama</span>
              </div>
              <h3 style={{ fontSize: '19px', fontWeight: '800', color: '#0f172a', margin: '0 0 14px 0', textAlign: 'left' }}>
                Visi PNB Press
              </h3>
              <blockquote style={{ textAlign: 'left', margin: '0 0 24px 0', borderLeft: '3.5px solid #1e3a8a', padding: '18px 22px', background: '#f8fafc', borderRadius: '8px', borderTop: 'none', borderRight: 'none', borderBottom: 'none', lineHeight: '1.7', fontSize: '14.5px', color: '#1e293b', fontStyle: 'normal', fontWeight: '500' }}>
                "Menjadi unit penerbitan perguruan tinggi vokasi unggulan yang terdepan dalam menyebarluaskan ilmu pengetahuan terapan, teknologi teruji, dan seni budaya nusantara berdaya saing global."
              </blockquote>
              <div className="foot" style={{ textAlign: 'left', marginTop: 'auto' }}>Arah Kebijakan Strategis Tri Dharma Vokasi</div>
            </div>

            <div className="card rv" style={{ transitionDelay: '.15s', textAlign: 'left', padding: '30px' }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                <span className="pill y">Misi Penerbitan</span>
              </div>
              <h3 style={{ fontSize: '19px', fontWeight: '800', color: '#0f172a', margin: '0 0 14px 0', textAlign: 'left' }}>
                Misi PNB Press
              </h3>
              <ul className="misi" style={{ textAlign: 'left', padding: 0, margin: '0 0 24px 0', display: 'grid', gap: '14px' }}>
                <li style={{ textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <span style={{ background: '#e0e7ff', color: '#1e3a8a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800', flexShrink: 0, marginTop: '2px' }}>✓</span>
                  <span style={{ fontSize: '14px', lineHeight: '1.65', color: '#334155' }}><b>Skrining Cerdas AI:</b> Menggunakan pemrosesan bahasa alami &amp; Logika Fuzzy Sugeno untuk validasi awal naskah.</span>
                </li>
                <li style={{ textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <span style={{ background: '#e0e7ff', color: '#1e3a8a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800', flexShrink: 0, marginTop: '2px' }}>✓</span>
                  <span style={{ fontSize: '14px', lineHeight: '1.65', color: '#334155' }}><b>Kemitraan Produksi Profesional:</b> Bekerjasama dengan Mitra Percetakan (Deepublish) untuk desain sampul &amp; cetak prima.</span>
                </li>
                <li style={{ textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                  <span style={{ background: '#e0e7ff', color: '#1e3a8a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800', flexShrink: 0, marginTop: '2px' }}>✓</span>
                  <span style={{ fontSize: '14px', lineHeight: '1.65', color: '#334155' }}><b>Katalog Terpadu:</b> Menghubungkan pembaca langsung ke distributor resmi melalui integrasi pembelian via WhatsApp.</span>
                </li>
              </ul>
              <div className="foot y" style={{ textAlign: 'left', marginTop: 'auto' }}>Pilar Publikasi Politeknik Negeri Bali</div>
            </div>
          </div>
        </div>
      </section>

      {/* KATALOG BUKU PUBLIK (FR-11, FR-12, FR-13) */}
      <section id="katalog" style={{ background: '#fff', borderTop: '1px solid var(--bd)' }}>
        <div className="wrap">
          <div className="head rv">
            <div>
              <div className="eyebrow">Koleksi Terbitan Resmi</div>
              <h2>Katalog Buku PNB Press</h2>
            </div>
            <p style={{ maxWidth: '400px' }}>
              Karya ilmiah, buku ajar, dan buku referensi dari 8 jurusan Politeknik Negeri Bali serta penulis eksternal.
            </p>
          </div>

          {/* FILTER KATEGORI */}
          <div className="tabs rv" id="tabs">
            {categories.map((c, n) => {
              const isOn = n === 0 ? activeCategory === null : activeCategory === c;
              return (
                <button
                  key={c}
                  className={`tab ${isOn ? 'on' : ''}`}
                  onClick={() => setActiveCategory(n === 0 ? null : c)}
                >
                  {c}
                </button>
              );
            })}
          </div>

          {/* FILTER JURUSAN DROPDOWN */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '13px', fontWeight: '600', color: '#4b5563' }}>Filter Jurusan:</span>
            <select
              value={activeJurusan}
              onChange={(e) => setActiveJurusan(e.target.value)}
              style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '12.5px', background: '#fff' }}
            >
              <option value="Semua">Semua Jurusan (TI, TE, TM, TS, AK, AB, PAR, UMUM)</option>
              {JURUSAN_LIST.map((j) => (
                <option key={j.id} value={j.id}>{j.nama} ({j.kode})</option>
              ))}
            </select>
            <span style={{ fontSize: '12.5px', color: '#6b7280', marginLeft: 'auto' }}>
              Menampilkan <b>{filteredBooks.length}</b> buku
            </span>
          </div>

          {/* BOOKS GRID */}
          <div className="books" id="books" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '22px' }}>
            {filteredBooks.length > 0 ? (
              filteredBooks.map((b) => (
                <article
                  className="book-card-item rv"
                  key={b.id}
                  onClick={() => setSelectedBook(b)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedBook(b);
                    }
                  }}
                  style={{
                    background: '#fff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '14px',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 4px 16px rgba(0,0,0,0.03)',
                    cursor: 'pointer',
                    transition: 'transform .2s ease, box-shadow .2s ease'
                  }}
                >
                  <div style={{ height: '190px', position: 'relative', overflow: 'hidden', background: '#0c1a52' }}>
                    <img
                      src={b.file_cover_final || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=500&auto=format&fit=crop&q=80'}
                      alt={b.judul}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: '10px',
                        left: '10px',
                        background: '#1e3a8a',
                        color: '#fff',
                        fontSize: '10.5px',
                        fontWeight: '700',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        letterSpacing: '0.02em'
                      }}
                    >
                      {getJurusanNama(b.id_jurusan)}
                    </span>
                    {b.status !== 'Selesai / Siap Terbit' && (
                      <span
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          background: '#f59e0b',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: '700',
                          padding: '2px 8px',
                          borderRadius: '4px',
                          letterSpacing: '0.02em'
                        }}
                      >
                        PRA-ISBN
                      </span>
                    )}
                  </div>

                  <div style={{ padding: '18px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '11px', color: '#1e3a8a', fontWeight: '700', letterSpacing: '0.03em', textTransform: 'uppercase' }}>
                      {b.kategori_buku} · Ref: {b.kode_referensi}
                    </span>
                    <h3
                      style={{
                        fontSize: '15.5px',
                        color: '#0f172a',
                        margin: '6px 0 8px',
                        lineHeight: 1.4,
                        fontWeight: '700',
                        minHeight: '44px',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden'
                      }}
                      title={b.judul}
                    >
                      {b.judul}
                    </h3>
                    <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 8px' }}>
                      Penulis: <b style={{ color: '#1e293b' }}>{b.nama_penulis_utama}</b>
                    </p>

                    <p
                      style={{
                        fontSize: '12.5px',
                        color: '#475569',
                        margin: '0 0 12px',
                        lineHeight: 1.55,
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}
                      title={b.sinopsis || b.deskripsi}
                    >
                      {b.sinopsis || b.deskripsi || 'Karya terbitan resmi Politeknik Negeri Bali berstandar Perpusnas RI.'}
                    </p>

                    <div style={{ fontSize: '11.5px', color: '#64748b', fontFamily: 'monospace', marginBottom: '16px' }}>
                      ISBN: {b.isbn ? <b style={{ color: '#1e293b' }}>{b.isbn}</b> : <span style={{ color: '#d97706' }}>Proses Pengajuan Perpusnas</span>}
                    </div>

                    <div style={{ marginTop: 'auto', paddingTop: '14px', borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                      <div style={{ minWidth: 0, flexShrink: 0 }}>
                        <div style={{ fontSize: '10px', color: '#64748b', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Harga Resmi</div>
                        <div style={{ fontSize: '16px', fontWeight: '800', color: '#0f172a', whiteSpace: 'nowrap' }}>
                          Rp {(b.harga || 85000).toLocaleString('id-ID')}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBook(b);
                          }}
                          style={{
                            background: '#f8fafc',
                            border: '1px solid #cbd5e1',
                            color: '#334155',
                            padding: '7px 12px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            transition: 'all .15s ease'
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" />
                          </svg>
                          Sinopsis
                        </button>
                        {/* FR-13: WhatsApp Buy Button */}
                        <a
                          href={getWhatsAppBuyLink(b)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            background: '#16a34a',
                            color: '#ffffff',
                            textDecoration: 'none',
                            padding: '7px 13px',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: '700',
                            whiteSpace: 'nowrap',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)',
                            transition: 'all .15s ease'
                          }}
                        >
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
                          </svg>
                          Beli via WA
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              ))
            ) : (
              <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '48px', color: '#6b7280' }}>
                Tidak ada buku yang cocok dengan kategori atau pencarian Anda.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* CTA Section - Floating Card matching image */}
      <section id="ajukan">
        <div className="wrap">
          <div className="cta-card rv">
            <div className="cta-content">
              <span className="cta-badge">Penerbitan Resmi Vokasi</span>
              <h2>Siap Menerbitkan Naskah Anda Bersama PNB Press?</h2>
              <p>
                Dapatkan pendampingan editorial profesional, pengurusan ISBN resmi Perpusnas RI,
                serta perlindungan hak cipta DJKI.
              </p>
            </div>
            <div className="cta-action">
              <a
                className="btn g cta-pri-btn"
                href="#ajukan"
                onClick={(e) => {
                  e.preventDefault();
                  login(ROLES.PENULIS);
                }}
              >
                Mulai Ajukan Naskah →
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ (1-Column Interactive Accordion) */}
      <section id="faq">
        <div className="wrap">
          <div className="head rv" style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div>
              <div className="eyebrow" style={{ margin: '0 auto 8px' }}>Pusat Informasi &amp; Panduan</div>
              <h2>Pertanyaan yang Sering Diajukan (FAQ)</h2>
            </div>
            <p style={{ margin: '8px auto 0', maxWidth: '600px' }}>
              Klik pada pertanyaan di bawah untuk membaca penjelasan mendalam mengenai alur penerbitan, pengajuan ISBN, skrining AI, dan pemesanan buku.
            </p>
          </div>

          <div className="faq-accordion rv">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={idx} className={`faq-box ${isOpen ? 'active' : ''}`}>
                  <button
                    type="button"
                    className="faq-question"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                  >
                    <span>{idx + 1}. {item.q}</span>
                    <span className="faq-icon">{isOpen ? '−' : '+'}</span>
                  </button>
                  {isOpen && (
                    <div className="faq-answer">
                      <p>{item.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Complete Institutional Footer */}
      <footer className="ln-ft">
        <div className="wrap">
          <div className="fg">
            {/* Col 1: Brand & Profile */}
            <div>
              <div className="fb" style={{ marginBottom: '16px' }}>
                <img
                  src="/pnb-press-logo.jpg"
                  alt="PNB Press - Politeknik Negeri Bali"
                  style={{
                    height: '46px',
                    width: 'auto',
                    display: 'block',
                    borderRadius: '6px'
                  }}
                />
              </div>
              <p className="fd">
                Unit pelaksana penerbitan resmi perguruan tinggi vokasi Politeknik Negeri Bali.
                Mendukung diseminasi riset terapan, standardisasi buku ajar vokasi ber-ISBN Perpusnas RI,
                evaluasi kelayakan berbasis AI, serta perlindungan hak cipta DJKI.
              </p>
              <div className="fc">
                <div>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" />
                  </svg>
                  <span>Gedung P3M, Kampus Bukit Jimbaran, Kuta Selatan, Badung, Bali - 80364</span>
                </div>
                <div>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                  </svg>
                  <span>(0361) 701981 / Hotline WA: +62 812-3899-1200</span>
                </div>
                <div>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
                  </svg>
                  <span>press@pnb.ac.id · p3m@pnb.ac.id</span>
                </div>
                <div>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                  </svg>
                  <span>Senin – Jumat: 08.00 – 16.00 WITA</span>
                </div>
              </div>
            </div>

            {/* Col 2: Navigation & Portals */}
            <div>
              <h5>Portal Sistem Terpadu</h5>
              <div className="fl">
                <a href="#top">Beranda &amp; Katalog Digital</a>
                <a href="#ajukan" onClick={(e) => { e.preventDefault(); login(ROLES.PENULIS); }}>Portal Penulis (Pengajuan Naskah)</a>
                <a href="#ajukan" onClick={(e) => { e.preventDefault(); login(ROLES.ADMIN); }}>Portal Admin PNB Press (Internal)</a>
                <a href="#ajukan" onClick={(e) => { e.preventDefault(); login(ROLES.MITRA); }}>Portal Mitra Produksi (Deepublish)</a>
                <a href="#ajukan" onClick={(e) => { e.preventDefault(); login(ROLES.DIREKTUR); }}>Dashboard Eksekutif Direktur</a>
                <a href="#katalog">Katalog Buku Terbit Resmi</a>
              </div>
            </div>

            {/* Col 3: Layanan Akademik */}
            <div>
              <h5>Layanan &amp; Regulasi</h5>
              <div className="fl">
                <a href="#faq" onClick={() => setOpenFaqIndex(3)}>Skrining Otomatis AI (NLP &amp; Fuzzy)</a>
                <a href="#faq" onClick={() => setOpenFaqIndex(4)}>Perjanjian Kerjasama (MoU Resmi)</a>
                <a href="#faq" onClick={() => setOpenFaqIndex(0)}>Penerbitan Berstandar ISBN Perpusnas</a>
                <a href="#faq" onClick={() => setOpenFaqIndex(1)}>Pemesanan Buku Resmi via WhatsApp</a>
                <a href="#faq" onClick={() => setOpenFaqIndex(2)}>Kolaborasi Penulis Tim (Co-Author)</a>
                <a href="#faq" onClick={() => setOpenFaqIndex(6)}>Rekening Resmi Pembayaran BLU PNB</a>
              </div>
            </div>

            {/* Col 4: Akreditasi & Afiliasi */}
            <div>
              <h5>Akreditasi &amp; Afiliasi</h5>
              <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '14px', lineHeight: 1.5 }}>
                Terdaftar di Asosiasi Penerbit Perguruan Tinggi Indonesia (APPTI) dan bermitra resmi dengan penerbit nasional.
              </p>
              <div className="af">
                <a href="https://perpusnas.go.id" target="_blank" rel="noreferrer">PERPUSNAS RI</a>
                <a href="https://appti.or.id" target="_blank" rel="noreferrer">APPTI PUSAT</a>
                <a href="https://pnb.ac.id" target="_blank" rel="noreferrer">POLITEKNIK BALI</a>
                <a href="https://deepublish.co.id" target="_blank" rel="noreferrer">DEEPUBLISH</a>
              </div>
            </div>
          </div>

          {/* Bottom Copyright & Legal Bar */}
          <div className="fbm">
            <span>© 2026 PNB Press · Politeknik Negeri Bali. Seluruh Hak Cipta Dilindungi Undang-Undang.</span>
            <div style={{ display: 'flex', gap: '18px' }}>
              <a href="#top" onClick={(e) => { e.preventDefault(); showToast('Syarat & Ketentuan Layanan PNB Press'); }}>Syarat &amp; Ketentuan</a>
              <span>·</span>
              <a href="#top" onClick={(e) => { e.preventDefault(); showToast('Kebijakan Privasi Data & Dokumen Naskah'); }}>Kebijakan Privasi</a>
              <span>·</span>
              <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Kembali ke Atas ↑</a>
            </div>
          </div>
        </div>
      </footer>

      {/* DETAIL BUKU & BELI VIA WA MODAL (FR-11, FR-12, FR-13) */}
      {selectedBook && (
        <div
          className="modal on"
          id="modal"
          onClick={(e) => {
            if (e.target.id === 'modal') setSelectedBook(null);
          }}
        >
          <div className="mb" style={{ maxWidth: '580px', width: '92%' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div>
                <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px' }}>
                  {selectedBook.kode_referensi} · {getJurusanNama(selectedBook.id_jurusan)}
                </span>
                <h3 style={{ fontSize: '18px', color: '#111827', margin: '8px 0 4px', lineHeight: 1.3 }}>
                  {selectedBook.judul}
                </h3>
                <small style={{ color: '#4b5563' }}>Penulis Utama: <b>{selectedBook.nama_penulis_utama}</b></small>
              </div>
              <button
                onClick={() => setSelectedBook(null)}
                style={{ background: 'none', border: 0, fontSize: '18px', cursor: 'pointer', color: '#6b7280' }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '14px 16px', borderRadius: '12px', fontSize: '13px', marginBottom: '16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '10px', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid #e2e8f0' }}>
                <div><span style={{ color: '#64748b' }}>Kategori:</span> <b style={{ color: '#0f172a' }}>{selectedBook.kategori_buku}</b></div>
                <div><span style={{ color: '#64748b' }}>ISBN:</span> <b style={{ color: '#0f172a' }}>{selectedBook.isbn || 'Proses Perpusnas (Pra-ISBN)'}</b></div>
                <div><span style={{ color: '#64748b' }}>Harga Resmi:</span> <span style={{ color: '#16a34a', fontWeight: '800' }}>Rp {(selectedBook.harga || 85000).toLocaleString('id-ID')}</span></div>
                <div><span style={{ color: '#64748b' }}>Penerbit:</span> <b style={{ color: '#0f172a' }}>PNB Press &amp; Mitra Deepublish</b></div>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1e3a8a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
                  </svg>
                  <b style={{ color: '#1e3a8a', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Sinopsis Buku:</b>
                </div>
                <p style={{ margin: 0, color: '#334155', lineHeight: 1.65, fontSize: '13.5px' }}>
                  {selectedBook.sinopsis || selectedBook.deskripsi || 'Buku ajar dan referensi keilmuan vokasi unggulan terbitan resmi Politeknik Negeri Bali bekerjasama dengan mitra penerbitan terpercaya.'}
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                className="btn"
                onClick={() => setSelectedBook(null)}
                style={{ background: '#f3f4f6', color: '#374151', border: '1px solid #d1d5db', padding: '8px 16px' }}
              >
                Tutup
              </button>

              {/* FR-13 WhatsApp Buy Button in Detail Modal */}
              <a
                href={getWhatsAppBuyLink(selectedBook)}
                target="_blank"
                rel="noreferrer"
                className="btn g"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '9px 20px', whiteSpace: 'nowrap' }}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z"/>
                </svg>
                Beli via WA Sekarang
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Chatbot FAB & Window */}
      <button
        className={`fab ${chatOpen ? 'on' : ''}`}
        id="fab"
        aria-label="Chat AI"
        onClick={() => setChatOpen(!chatOpen)}
      >
        <svg className="c" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          <path d="M9 11h.01M12 11h.01M15 11h.01" />
        </svg>
        <svg className="x" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </button>

      <div className={`cw ${chatOpen ? 'on' : ''}`} id="cw">
        <div className="ch2">
          <b>Asisten AI PNB Press</b>
          <small>Tanya seputar penerbitan &amp; katalog</small>
        </div>
        <div className="cm" id="cm" ref={chatMessagesRef}>
          {chatMessages.map((m, i) => (
            <div key={i} className={`m ${m.isMe ? 'me' : 'bot'}`}>{m.text}</div>
          ))}
          {isTyping && (
            <div className="m bot ty"><i /><i /><i /></div>
          )}
        </div>
        <div className="chips" id="chips">
          {['Cara ajukan naskah', 'Urus ISBN', 'Beli via WA', 'Kontak'].map((c) => (
            <button key={c} onClick={() => ask(c)}>{c}</button>
          ))}
        </div>
        <form
          className="cf"
          id="cf"
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <input
            id="ci"
            ref={chatInputRef}
            placeholder="Tulis pertanyaan..."
            autoComplete="off"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
          />
          <button aria-label="Kirim" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}
