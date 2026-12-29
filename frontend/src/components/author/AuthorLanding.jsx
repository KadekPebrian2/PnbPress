import React, { useState, useEffect, useMemo } from 'react';
import { useAuth, ROLES } from '../../context/AuthContext';
import { useManuscripts } from '../../context/ManuscriptContext';
import { api } from '../../services/api';
import '../../styles/author-landing.css';
import PnbEmblem from '../PnbEmblem';
import FloatingChatbot from '../FloatingChatbot';
import { JURUSAN_LIST, INITIAL_MANUSCRIPTS } from '../../data/masterData';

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
    q: "Bagaimana cara kerja pengecekan awal kelayakan naskah?",
    a: "Sistem melakukan pemeriksaan otomatis terhadap jumlah halaman, kelengkapan 6 struktur standar buku terbit (Halaman Judul, Kata Pengantar, Daftar Isi, Bab/Isi Utama, Daftar Pustaka, Profil Penulis), serta pengecekan kemiripan teks internal sebelum naskah ditinjau oleh Admin PNB Press."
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
  const { login, logout, setViewPublicLanding, openAuthPage, currentUser, showToast } = useAuth();
  const { manuscripts } = useManuscripts();

  const [activeCategory, setActiveCategory] = useState(null);
  const [activeJurusan, setActiveJurusan] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);
  const [openFaqIndex, setOpenFaqIndex] = useState(null); // Accordion tertutup secara default saat awal dimuat

  const [scrolled, setScrolled] = useState(false);
  const [activeNav, setActiveNav] = useState(0);
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [publicBooks, setPublicBooks] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogOffline, setCatalogOffline] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.picture]);

  useEffect(() => {
    if (selectedBook) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [selectedBook]);

  const loadPublicCatalog = () => {
    setCatalogLoading(true);
    setCatalogOffline(false);
    return api
      .listPublicKatalog()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.items || res?.data || [];
        setPublicBooks(list);
      })
      .catch(() => {
        setCatalogOffline(true);
        const fallback = (INITIAL_MANUSCRIPTS || []).filter(
          (m) => m.is_published || m.status === 'Selesai / Siap Terbit'
        );
        setPublicBooks(fallback);
      })
      .finally(() => {
        setCatalogLoading(false);
      });
  };

  useEffect(() => {
    loadPublicCatalog();
  }, [currentUser?.id]);

  const categories = [
    "Semua Kategori",
    "Buku Ajar",
    "Buku Referensi",
    "Monograf",
    "Buku Umum"
  ];

  // Books for public catalog (FR-11: sumber tunggal dari /api/v1/katalog agar identik saat login maupun tanpa login)
  const catalogBooks = useMemo(() => {
    if (!catalogOffline) {
      return publicBooks;
    }
    const fromAuth = manuscripts.filter((m) => m.is_published || m.status === 'Selesai / Siap Terbit');
    const merged = [...publicBooks];
    fromAuth.forEach((m) => {
      if (!merged.some((p) => p.id === m.id)) merged.push(m);
    });
    return merged;
  }, [publicBooks, manuscripts, catalogOffline]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogBooks.filter((b) => {
      const matchCat = !activeCategory || activeCategory === 'Semua Kategori' || b.kategori_buku === activeCategory;
      const matchJur = activeJurusan === 'Semua' || String(b.id_jurusan) === String(activeJurusan);
      const matchQ =
        !q ||
        (b.judul || '').toLowerCase().includes(q) ||
        (b.nama_penulis_utama || '').toLowerCase().includes(q) ||
        (b.isbn && b.isbn.toLowerCase().includes(q)) ||
        (b.kode_referensi || '').toLowerCase().includes(q);
      return matchCat && matchJur && matchQ;
    });
  }, [catalogBooks, activeCategory, activeJurusan, searchQuery]);

  const getJurusanNama = (id) => JURUSAN_LIST.find((j) => j.id === Number(id))?.nama || 'Umum';

  useEffect(() => {
    let rafId = 0;
    let lastScrolled = window.scrollY > 10;
    let lastNav = 0;

    const updateScrollState = () => {
      rafId = 0;
      const nextScrolled = window.scrollY > 10;
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled;
        setScrolled(nextScrolled);
      }
      let k = 0;
      const sections = ['visi', 'katalog', 'faq'];
      for (let n = 0; n < sections.length; n += 1) {
        const el = document.getElementById(sections[n]);
        if (el && el.getBoundingClientRect().top < 140) k = n + 1;
      }
      if (k !== lastNav) {
        lastNav = k;
        setActiveNav(k);
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateScrollState);
    };
    window.addEventListener('scroll', onScroll, { passive: true });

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
    window.addEventListener('resize', onResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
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
                title={currentUser ? `${currentUser.name} (${currentUser.roleLabel})` : 'Menu akun'}
                style={{ overflow: 'hidden', padding: currentUser?.picture && !avatarError ? 0 : undefined }}
                onClick={(e) => {
                  e.stopPropagation();
                  setAccountOpen(!accountOpen);
                }}
              >
                {currentUser ? (
                  currentUser.picture && !avatarError ? (
                    <img
                      src={currentUser.picture}
                      alt={currentUser.name}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarError(true)}
                      style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', display: 'block' }}
                    />
                  ) : (
                    <span style={{ fontWeight: 700, fontSize: '0.85rem', letterSpacing: '0.02em' }}>
                      {currentUser.avatar || (currentUser.name || 'U').slice(0, 2).toUpperCase()}
                    </span>
                  )
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
                  </svg>
                )}
              </button>
              <div className="dd" onClick={(e) => e.stopPropagation()} style={currentUser ? { minWidth: '235px' } : undefined}>
                {currentUser ? (
                  <>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      padding: '8px 10px 10px',
                      borderBottom: '1px solid #e5e7eb',
                      marginBottom: '4px',
                    }}>
                      <div style={{
                        width: '36px',
                        height: '36px',
                        borderRadius: '50%',
                        background: '#1e3a8a',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        flexShrink: 0,
                        overflow: 'hidden',
                      }}>
                        {currentUser.picture && !avatarError ? (
                          <img
                            src={currentUser.picture}
                            alt={currentUser.name}
                            referrerPolicy="no-referrer"
                            onError={() => setAvatarError(true)}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                        ) : (
                          currentUser.avatar || (currentUser.name || 'U').slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{
                          fontWeight: 700,
                          fontSize: '0.84rem',
                          color: '#111827',
                          lineHeight: 1.25,
                          whiteSpace: 'normal',
                          wordBreak: 'break-word',
                        }}>
                          {currentUser.name}
                        </div>
                        <div style={{
                          fontSize: '0.73rem',
                          color: '#6b7280',
                          lineHeight: 1.3,
                          marginTop: '2px',
                          whiteSpace: 'normal',
                          wordBreak: 'break-word',
                        }}>
                          {currentUser.email || currentUser.roleLabel}
                        </div>
                      </div>
                    </div>
                    <button onClick={() => { setAccountOpen(false); setViewPublicLanding(false); }}>
                      <span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg>
                      </span>
                      Kembali ke Dashboard
                    </button>
                    <button
                      onClick={() => { setAccountOpen(false); logout(); }}
                      style={{ color: '#dc2626' }}
                    >
                      <span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                      </span>
                      Keluar
                    </button>
                  </>
                ) : (
                  <>
                    <button onClick={() => openAuthPage('login')}>
                      <span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/></svg>
                      </span>
                      Sign In (Masuk)
                    </button>
                    <button onClick={() => openAuthPage('register')}>
                      <span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>
                      </span>
                      Sign Up (Daftar Penulis)
                    </button>
                  </>
                )}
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
            Unit penerbitan resmi Politeknik Negeri Bali di bawah pengelolaan P3M yang mendukung Tri Dharma Perguruan Tinggi melalui penerbitan buku ajar, referensi, hasil penelitian terapan, dan pengabdian kepada masyarakat secara terpadu bagi sivitas akademika dan mitra eksternal.
          </p>
          <div>
            <a
              className="btn g"
              href="#ajukan"
              onClick={(e) => {
                e.preventDefault();
                if (currentUser) {
                  setViewPublicLanding(false);
                } else {
                  openAuthPage('login');
                }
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
              <div className="eyebrow">Profil, Visi &amp; Misi Institusi</div>
              <h2>Komitmen Mutu Penerbitan PNB Press</h2>
            </div>
          </div>

          <div className="grid2">
            <div className="card rv" style={{ textAlign: 'left', padding: '30px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                <span className="pill">Visi Utama</span>
              </div>
              <h3 style={{ fontSize: '19px', fontWeight: '800', color: '#0f172a', margin: '0 0 14px 0', textAlign: 'left' }}>
                Visi PNB Press
              </h3>
              <blockquote style={{ textAlign: 'left', margin: '0 0 18px 0', borderLeft: '3.5px solid #1e3a8a', padding: '18px 22px', background: '#f8fafc', borderRadius: '8px', borderTop: 'none', borderRight: 'none', borderBottom: 'none', lineHeight: '1.7', fontSize: '14.5px', color: '#1e293b', fontStyle: 'normal', fontWeight: '600' }}>
                &ldquo;Menjadi penerbit terdepan yang menghasilkan karya tulis ilmu terapan bermutu, legal, dan berdaya saing internasional.&rdquo;
              </blockquote>
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '16px 18px', marginBottom: '20px', fontSize: '13.5px', lineHeight: '1.65', color: '#334155' }}>
                <div style={{ fontWeight: '700', color: '#0f172a', marginBottom: '6px' }}>Tentang PNB Press</div>
                <p style={{ margin: '0 0 8px 0' }}>
                  Unit penerbitan resmi di lingkungan Politeknik Negeri Bali berdasarkan <b>Keputusan Direktur PNB Nomor 25162/DST/PL8/TU.01.04/2026</b> yang pengelolaannya dilaksanakan oleh <b>Pusat Penelitian dan Pengabdian kepada Masyarakat (P3M)</b>.
                </p>
                <p style={{ margin: 0 }}>
                  Mendukung pelaksanaan Tri Dharma Perguruan Tinggi melalui penerbitan buku ajar, referensi, hasil penelitian terapan, dan pengabdian kepada masyarakat secara terpadu dan sesuai SOP bagi pemangku kepentingan internal maupun mitra eksternal.
                </p>
              </div>
              <div className="foot" style={{ textAlign: 'left', marginTop: 'auto' }}>Menerbitkan karya vokasi yang bermutu, ber-ISBN, dan berdaya saing</div>
            </div>

            <div className="card rv" style={{ transitionDelay: '.15s', textAlign: 'left', padding: '30px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
                <span className="pill y">Misi Penerbitan</span>
              </div>
              <h3 style={{ fontSize: '19px', fontWeight: '800', color: '#0f172a', margin: '0 0 14px 0', textAlign: 'left' }}>
                Misi PNB Press
              </h3>
              <ul className="misi" style={{ textAlign: 'left', padding: 0, margin: '0 0 24px 0', display: 'grid', gap: '12px' }}>
                {[
                  'Menyelenggarakan layanan penerbitan buku ber-ISBN yang mudah diakses oleh dosen, tenaga kependidikan, mahasiswa, serta mitra dan masyarakat umum di luar PNB.',
                  'Menerbitkan buku ajar, modul, buku referensi, monograf, dan bunga rampai terapan yang bermutu dengan standar nasional dan regional Asia-Pasifik, melalui proses penyuntingan dan telaah sejawat (peer review) yang berkarakter bangsa.',
                  'Mendiseminasikan hasil penelitian terapan dan pengabdian kepada masyarakat berbasis ilmu pengetahuan dan teknologi dalam bentuk buku yang dapat dimanfaatkan dunia pendidikan, industri, dan masyarakat.',
                  'Memperluas jaringan kerja sama penerbitan, distribusi, dan pemasaran dengan mitra di dalam negeri dan kawasan ASPAC, termasuk penerbitan karya berbahasa asing dan berbahasa Inggris.',
                  'Menerapkan tata kelola penerbitan yang inovatif, transparan, dan akuntabel berdasarkan SOP, kepatuhan hak cipta dan etika publikasi, serta dukungan sistem digital (online submission, buku elektronik, dan pelacakan proses naskah).',
                  'Mengangkat potensi lokal, khususnya pariwisata, budaya, dan kearifan Bali, ke dalam karya tulis yang memperkuat keunggulan institusi berorientasi pariwisata.',
                ].map((misiText, idx) => (
                  <li key={idx} style={{ textAlign: 'left', display: 'flex', alignItems: 'flex-start', gap: '11px' }}>
                    <span style={{ background: '#e0e7ff', color: '#1e3a8a', width: '22px', height: '22px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800', flexShrink: 0, marginTop: '2px' }}>
                      {idx + 1}
                    </span>
                    <span style={{ fontSize: '13.5px', lineHeight: '1.6', color: '#334155' }}>{misiText}</span>
                  </li>
                ))}
              </ul>
              <div className="foot y" style={{ textAlign: 'left', marginTop: 'auto' }}>Pilar Publikasi Politeknik Negeri Bali (P3M)</div>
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
            {catalogLoading ? (
              <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '36px 20px', color: '#64748b', fontSize: '14px' }}>
                Memuat katalog buku PNB Press...
              </div>
            ) : filteredBooks.length > 0 ? (
              filteredBooks.map((b) => (
                <article
                  className="book-card-item"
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
              <div style={{ gridColumn: '1/-1', textAlign: 'center', padding: '42px 20px', color: '#475569', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '12px' }}>
                <p style={{ margin: '0 0 12px', fontSize: '14px' }}>
                  {catalogOffline
                    ? 'Server backend belum terhubung. Menampilkan data katalog cadangan jika tersedia.'
                    : 'Tidak ada buku yang cocok dengan kategori/pencarian Anda, atau belum ada buku yang ditayangkan.'}
                </p>
                <button
                  type="button"
                  onClick={loadPublicCatalog}
                  style={{ background: '#1e3a8a', color: '#fff', border: 0, padding: '8px 16px', borderRadius: '8px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Muat Ulang Katalog
                </button>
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
                  if (currentUser) {
                    setViewPublicLanding(false);
                  } else {
                    openAuthPage('login');
                  }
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
                <a href="#faq" onClick={() => setOpenFaqIndex(3)}>Skrining Kelayakan Naskah</a>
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
          style={{ overflowY: 'auto', padding: '20px 16px' }}
          onClick={(e) => {
            if (e.target.id === 'modal') setSelectedBook(null);
          }}
        >
          <div className="mb" style={{ maxWidth: '680px', width: '94%', padding: '28px 30px', maxHeight: '90vh', overflowY: 'auto', overscrollBehavior: 'contain' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div>
                <span style={{ background: '#1e3a8a', color: '#fff', fontSize: '10.5px', fontWeight: '700', padding: '2px 8px', borderRadius: '4px' }}>
                  {selectedBook.kode_referensi} · {getJurusanNama(selectedBook.id_jurusan)}
                </span>
                <h3 style={{ fontSize: '18px', color: '#111827', margin: '8px 0 4px', lineHeight: 1.3 }}>
                  {selectedBook.judul}
                </h3>
                <small style={{ color: '#4b5563', display: 'block' }}>
                  Penulis Utama: <b>{selectedBook.nama_penulis_utama}</b>
                </small>
                {selectedBook.anggota_penulis?.length > 0 && (
                  <small style={{ color: '#6b7280', display: 'block', marginTop: '2px' }}>
                    Tim Penulis: {selectedBook.anggota_penulis.map((a) => a.nama_anggota).join(', ')}
                  </small>
                )}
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
                <div><span style={{ color: '#64748b' }}>Penerbit:</span> <b style={{ color: '#0f172a' }}>PNB Press · Politeknik Negeri Bali</b></div>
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

      {/* Floating Chatbot Asisten Virtual PNB Press (FR-16) */}
      <FloatingChatbot modeLabel="Tanya seputar alur penerbitan & katalog" />
    </div>
  );
}
