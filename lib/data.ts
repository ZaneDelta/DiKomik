export type ComicCategory = "Project" | "Mirror" | "OneShot";
export type ComicType = "Manhwa" | "Manga" | "Manhua";
export type ComicStatus = "Ongoing" | "Completed" | "Hiatus";

export interface Chapter {
  id: string;
  slug: string;
  number: number;
  chapterLabel: string;
  title: string;
  readTime: string;
  publishedAt: string;
  createdAt?: string;
  pages: string[];
}

export interface Comic {
  id: string;
  slug: string;
  title: string;
  altTitle: string;
  synopsis: string;
  author: string;
  artist: string;
  category: ComicCategory;
  type: ComicType;
  status: ComicStatus;
  genres: string[];
  rating: number;
  views: number;
  releaseYear: number;
  updatedAt: string;
  featured?: boolean;
  coverUrl: string | null;
  chapters: Chapter[];
}

export interface Banner {
  id: string;
  imageUrl: string;
  href?: string;
  alt: string;
  badge?: string;
}

type PageTheme = "action" | "fantasy" | "slice";

function buildPages(theme: PageTheme, count = 6): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const pageNum = (idx % 6) + 1;
    return `/comics/pages/${theme}-${pageNum}.svg`;
  });
}

function buildSeriesChapters(
  slug: string,
  latestNumber: number,
  count: number,
  theme: PageTheme,
  baseDaysAgo: number
): Chapter[] {
  const titles = [
    "Awal Kebangkitan",
    "Gerbang yang Terlupakan",
    "Ujian Pertama",
    "Bayangan di Balik Tirai",
    "Puncak Pertarungan",
  ];

  return Array.from({ length: count }, (_, idx) => {
    const num = latestNumber - idx;
    const date = new Date(2026, 11, 16 - baseDaysAgo - idx * 3);
    const isoDate = date.toISOString().slice(0, 10);
    return {
      id: `${slug}-ch-${num}`,
      slug: `chapter-${num}`,
      number: num,
      chapterLabel: `Chapter ${String(num).padStart(2, "0")}`,
      title: titles[idx % titles.length],
      readTime: `${5 + ((num + idx) % 6)} menit`,
      publishedAt: isoDate,
      pages: buildPages(theme, 6),
    };
  });
}

function buildOneShotChapter(
  slug: string,
  theme: PageTheme,
  publishedAt: string
): Chapter[] {
  return [
    {
      id: `${slug}-oneshot`,
      slug: "oneshot",
      number: 1,
      chapterLabel: "OneShot",
      title: "Kisah Lengkap",
      readTime: "12 menit",
      publishedAt,
      pages: buildPages(theme, 6),
    },
  ];
}

interface SeedSpec {
  slug: string;
  title: string;
  altTitle: string;
  category: ComicCategory;
  type: ComicType;
  status: ComicStatus;
  genres: string[];
  author: string;
  artist: string;
  rating: number;
  views: number;
  releaseYear: number;
  latestChapter: number;
  chapterCount: number;
  theme: PageTheme;
  featured?: boolean;
  synopsis: string;
}

const SEEDS: SeedSpec[] = [
  // 18 Project
  {
    slug: "bayangan-pedang-nirwana",
    title: "Bayangan Pedang Nirwana",
    altTitle: "Shadow Blade of Nirvana",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Action", "Fantasy", "Adventure"],
    author: "Raka Pratama",
    artist: "Studio Aksara",
    rating: 4.8,
    views: 482900,
    releaseYear: 2025,
    latestChapter: 114,
    chapterCount: 5,
    theme: "action",
    featured: true,
    synopsis:
      "Setelah sekte pedang kuno runtuh dalam satu malam, Arka mewarisi bilah bayangan terlarang yang mampu membelah batas antar dimensi. Demi menyelamatkan kakaknya, ia harus menaklukkan sembilan menara guardian.",
  },
  {
    slug: "akademi-alkemis-bintang",
    title: "Akademi Alkemis Bintang",
    altTitle: "Starlight Alchemist Academy",
    category: "Project",
    type: "Manga",
    status: "Ongoing",
    genres: ["Fantasy", "Adventure", "Mystery"],
    author: "Hana Mizuki",
    artist: "Kurogane",
    rating: 4.7,
    views: 319400,
    releaseYear: 2025,
    latestChapter: 78,
    chapterCount: 5,
    theme: "fantasy",
    featured: true,
    synopsis:
      "Di kota terapung Celestia, setiap pelajar dinilai dari rasi bintang alkimia mereka. Noa yang awalnya dianggap tanpa bakat menemukan resep batu astral yang telah hilang selama lima abad.",
  },
  {
    slug: "koki-dungeon-jakarta",
    title: "Koki Dungeon Nusantara",
    altTitle: "Nusantara Dungeon Chef",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Comedy", "Adventure", "Fantasy"],
    author: "Bagas Wijaya",
    artist: "Dapur Komik",
    rating: 4.6,
    views: 294100,
    releaseYear: 2026,
    latestChapter: 52,
    chapterCount: 4,
    theme: "slice",
    featured: true,
    synopsis:
      "Alih-alih bertarung demi ketenaran, chef muda bernama Gilang membuka warung makan di lantai dasar dungeon peringkat-S. Ramuan rempah dan daging monster buatannya justru membuat para hunter rela antre berjam-jam.",
  },
  {
    slug: "kronik-pemburu-waktu",
    title: "Kronik Pemburu Waktu",
    altTitle: "Chronicles of Time Hunter",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Sci-Fi", "Action", "Mystery"],
    author: "Davin Kusuma",
    artist: "Vortex Ink",
    rating: 4.6,
    views: 215800,
    releaseYear: 2025,
    latestChapter: 64,
    chapterCount: 4,
    theme: "action",
    synopsis:
      "Ketika garis waktu dunia retak akibat eksperimen portal kuantum, agen khusus unit Kronos dikirim ke masa lalu untuk menangkap para pembelot sejarah sebelum masa depan lenyap.",
  },
  {
    slug: "senja-di-stasiun-shibuya",
    title: "Senja di Stasiun Shibuya",
    altTitle: "Dusk at Shibuya Station",
    category: "Project",
    type: "Manga",
    status: "Completed",
    genres: ["Romance", "Drama", "Slice of Life"],
    author: "Aoi Takahashi",
    artist: "Aoi Takahashi",
    rating: 4.6,
    views: 187500,
    releaseYear: 2024,
    latestChapter: 45,
    chapterCount: 4,
    theme: "slice",
    synopsis:
      "Dua orang asing yang selalu menunggu kereta terakhir pukul 23.40 mulai bertukar catatan harian di bangku peron yang sama, tanpa menyadari mereka sedang menyembuhkan luka masa lalu satu sama lain.",
  },
  {
    slug: "raja-tombak-langit-kesembilan",
    title: "Raja Tombak Langit Kesembilan",
    altTitle: "Ninth Heaven Spear Sovereign",
    category: "Project",
    type: "Manhua",
    status: "Ongoing",
    genres: ["Action", "Adventure", "Fantasy"],
    author: "Lin Feng",
    artist: "Dragon Brush",
    rating: 4.4,
    views: 263400,
    releaseYear: 2024,
    latestChapter: 142,
    chapterCount: 5,
    theme: "action",
    synopsis:
      "Terlahir kembali ke masa remajanya dengan ingatan seorang grandmaster tombak, Yun Hao bertekad membangkitkan kembali klannya dan menantang sembilan sekte penguasa daratan langit.",
  },
  {
    slug: "arsitek-labirin-besi",
    title: "Arsitek Labirin Besi",
    altTitle: "Iron Labyrinth Architect",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Adventure", "Mystery", "Fantasy"],
    author: "Nadia Permata",
    artist: "Monolith Art",
    rating: 4.5,
    views: 164200,
    releaseYear: 2025,
    latestChapter: 39,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Seorang insinyur sipil terlempar ke dunia penuh menara mekanis raksasa. Dengan kecerdasan tata ruang dan perangkap presisi, ia membangun benteng paling aman di dunia yang penuh kekacauan.",
  },
  {
    slug: "detektif-neon-2099",
    title: "Detektif Neon 2099",
    altTitle: "Neon Detective 2099",
    category: "Project",
    type: "Manga",
    status: "Ongoing",
    genres: ["Sci-Fi", "Mystery", "Drama"],
    author: "Kenji Sato",
    artist: "CyberPress",
    rating: 4.4,
    views: 142300,
    releaseYear: 2025,
    latestChapter: 31,
    chapterCount: 4,
    theme: "action",
    synopsis:
      "Di kota bawah tanah yang tidak pernah melihat matahari, detektif cyborg Rei menyelidiki kasus hilangnya memori warga yang terhubung dengan jaringan AI raksasa kota.",
  },
  {
    slug: "putri-taman-kaca",
    title: "Putri Taman Kaca",
    altTitle: "Princess of the Glass Garden",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Romance", "Fantasy", "Drama"],
    author: "Clara S.",
    artist: "Velvet Atelier",
    rating: 4.8,
    views: 341200,
    releaseYear: 2025,
    latestChapter: 67,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Terbangun sebagai bangsawan figuran dalam novel tragis yang pernah ia baca, Evelina memilih merawat taman kristal kerajaan sambil diam-diam membatalkan seluruh alur kehancuran keluarganya.",
  },
  {
    slug: "penjinak-naga-terakhir",
    title: "Penjinak Naga Terakhir",
    altTitle: "The Last Dragon Tamer",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Fantasy", "Action", "Adventure"],
    author: "Reza Mahendra",
    artist: "Ember Studio",
    rating: 4.6,
    views: 229000,
    releaseYear: 2025,
    latestChapter: 88,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Ketika ras naga dianggap punah selama tiga ratus tahun, sebuah telur naga bercahaya biru menetas di tangan seorang penjaga kandang muda di perbatasan kekaisaran.",
  },
  {
    slug: "catatan-harian-toko-kopi",
    title: "Catatan Harian Toko Kopi",
    altTitle: "Coffee Shop Daily Notes",
    category: "Project",
    type: "Manga",
    status: "Ongoing",
    genres: ["Slice of Life", "Comedy", "Romance"],
    author: "Yuki Mori",
    artist: "Yuki Mori",
    rating: 4.4,
    views: 118500,
    releaseYear: 2024,
    latestChapter: 56,
    chapterCount: 4,
    theme: "slice",
    synopsis:
      "Sebuah kedai kopi kecil di sudut gang tua menjadi tempat berkumpulnya mahasiswa, ilustrator, dan musisi jalanan dengan kisah hangat serta tingkah kocak setiap harinya.",
  },
  {
    slug: "sumpah-ksatria-salju",
    title: "Sumpah Ksatria Salju",
    altTitle: "Oath of the Frost Knight",
    category: "Project",
    type: "Manhwa",
    status: "Hiatus",
    genres: ["Action", "Drama", "Fantasy"],
    author: "Tariq Alamsyah",
    artist: "Northwind",
    rating: 4.4,
    views: 176400,
    releaseYear: 2024,
    latestChapter: 73,
    chapterCount: 4,
    theme: "action",
    synopsis:
      "Untuk melindungi wilayah utara dari musim dingin abadi, Ksatria Leon mengikat kontrak dengan roh es purba yang menuntut pengorbanan ingatan setiap kali kekuatannya digunakan.",
  },
  {
    slug: "kode-merah-stasiun-orbit",
    title: "Kode Merah Stasiun Orbit",
    altTitle: "Code Red Orbital Station",
    category: "Project",
    type: "Manga",
    status: "Ongoing",
    genres: ["Sci-Fi", "Horror", "Mystery"],
    author: "Shinji Kuroda",
    artist: "Shinji Kuroda",
    rating: 4.4,
    views: 132700,
    releaseYear: 2026,
    latestChapter: 24,
    chapterCount: 3,
    theme: "action",
    synopsis:
      "Komunikasi dengan Bumi terputus saat kru stasiun penelitian orbit menangkap sinyal biologis tak dikenal di sektor kargo. Lima peneliti harus bertahan hidup hingga pesawat penyelamat tiba.",
  },
  {
    slug: "warisan-tabib-gunung-awan",
    title: "Warisan Tabib Gunung Awan",
    altTitle: "Cloud Mountain Physician Legacy",
    category: "Project",
    type: "Manhua",
    status: "Ongoing",
    genres: ["Adventure", "Drama", "Fantasy"],
    author: "Chen Wei",
    artist: "Jade Ink",
    rating: 4.5,
    views: 198300,
    releaseYear: 2025,
    latestChapter: 95,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Berbekal kitab pengobatan kuno dan teknik akupunktur energi murni, tabib muda Su Yan berkelana menyembuhkan wabah misterius sekaligus mengungkap konspirasi di istana.",
  },
  {
    slug: "bisikan-rumah-tua-cempaka",
    title: "Bisikan Rumah Tua Cempaka",
    altTitle: "Whispers of Cempaka Manor",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Horror", "Mystery", "Drama"],
    author: "Sinta Lestari",
    artist: "Nocturne Works",
    rating: 4.6,
    views: 204600,
    releaseYear: 2026,
    latestChapter: 29,
    chapterCount: 3,
    theme: "slice",
    synopsis:
      "Seorang restorator bangunan tua menerima proyek memperbaiki rumah kolonial di lereng bukit. Semakin banyak dinding yang ia kupas, semakin jelas pesan tersembunyi dari penghuni masa lalu.",
  },
  {
    slug: "melodi-di-balik-hujan",
    title: "Melodi di Balik Hujan",
    altTitle: "Melody Behind the Rain",
    category: "Project",
    type: "Manga",
    status: "Completed",
    genres: ["Romance", "Slice of Life", "Drama"],
    author: "Ren Haruka",
    artist: "Ren Haruka",
    rating: 4.6,
    views: 171200,
    releaseYear: 2023,
    latestChapter: 42,
    chapterCount: 3,
    theme: "slice",
    synopsis:
      "Seorang pianis yang kehilangan kepercayaan diri setelah gagal di kompetisi nasional kembali menemukan warna musiknya lewat lagu jalanan yang dimainkan gadis pemain biola saat hujan turun.",
  },
  {
    slug: "kebangkitan-necromancer-muda",
    title: "Kebangkitan Necromancer Muda",
    altTitle: "Rise of the Young Necromancer",
    category: "Project",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Action", "Fantasy", "Adventure"],
    author: "Hyeon Jin",
    artist: "Obsidian Studio",
    rating: 4.7,
    views: 412000,
    releaseYear: 2025,
    latestChapter: 109,
    chapterCount: 5,
    theme: "action",
    synopsis:
      "Dikhianati oleh party-nya di ruang bos dungeon paling mematikan, Kain bangkit dengan class rahasia Penguasa Arwah yang mampu memanggil kembali para pahlawan masa lampau.",
  },
  {
    slug: "penjaga-menara-mercusuar",
    title: "Penjaga Menara Mercusuar",
    altTitle: "Keeper of the Lighthouse",
    category: "Project",
    type: "Manga",
    status: "Ongoing",
    genres: ["Mystery", "Drama", "Slice of Life"],
    author: "Minato K.",
    artist: "Minato K.",
    rating: 4.3,
    views: 94200,
    releaseYear: 2026,
    latestChapter: 19,
    chapterCount: 3,
    theme: "slice",
    synopsis:
      "Di pulau terpencil yang diselimuti kabut laut, lampu mercusuar tua tidak hanya memandu kapal yang tersesat, tetapi juga membawa kenangan orang-orang yang pernah berlayar.",
  },

  // 6 Mirror
  {
    slug: "petarung-jalanan-neo-seoul",
    title: "Petarung Jalanan Neo Seoul",
    altTitle: "Neo Seoul Street Brawler",
    category: "Mirror",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Action", "Drama"],
    author: "Park Ji-Hoon",
    artist: "Redline Art",
    rating: 4.5,
    views: 256000,
    releaseYear: 2025,
    latestChapter: 92,
    chapterCount: 4,
    theme: "action",
    synopsis:
      "Demi melunasi hutang keluarganya tanpa kehilangan harga diri, Tae-Min memasuki turnamen bela diri bawah tanah paling brutal yang mempertemukan petarung dari seluruh penjuru kota.",
  },
  {
    slug: "legenda-pedagang-rempah",
    title: "Legenda Pedagang Rempah",
    altTitle: "Legend of the Spice Merchant",
    category: "Mirror",
    type: "Manhua",
    status: "Ongoing",
    genres: ["Adventure", "Comedy", "Drama"],
    author: "Zhao Ming",
    artist: "Golden Silk",
    rating: 4.4,
    views: 149000,
    releaseYear: 2024,
    latestChapter: 84,
    chapterCount: 4,
    theme: "slice",
    synopsis:
      "Berawal dari gerobak kayu sederhana di kota pelabuhan, seorang pedagang muda membangun jaringan perdagangan lintas benua dengan kecerdikan diplomasi dan strategi pasar yang tak terduga.",
  },
  {
    slug: "penyihir-perpustakaan-terlarang",
    title: "Penyihir Perpustakaan Terlarang",
    altTitle: "Mage of the Forbidden Library",
    category: "Mirror",
    type: "Manga",
    status: "Ongoing",
    genres: ["Fantasy", "Mystery", "Adventure"],
    author: "Sora Tsukino",
    artist: "Sora Tsukino",
    rating: 4.6,
    views: 208500,
    releaseYear: 2025,
    latestChapter: 48,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Setiap buku di lantai bawah tanah perpustakaan agung menyimpan dunia sihir yang hidup. Tugas pustakawan Elira adalah menangkap monster yang kabur dari halaman-halaman buku yang sobek.",
  },
  {
    slug: "sang-pelari-maraton-senja",
    title: "Sang Pelari Maraton Senja",
    altTitle: "Twilight Marathon Runner",
    category: "Mirror",
    type: "Manga",
    status: "Completed",
    genres: ["Drama", "Slice of Life"],
    author: "Daichi Mori",
    artist: "Daichi Mori",
    rating: 4.4,
    views: 121400,
    releaseYear: 2023,
    latestChapter: 36,
    chapterCount: 3,
    theme: "slice",
    synopsis:
      "Setelah cedera lutut memupus mimpinya di lintasan 100 meter, Haruto menemukan semangat baru melalui tim lari jarak jauh sekolah yang hampir dibubarkan.",
  },
  {
    slug: "dunia-tanpa-gravitasi",
    title: "Dunia Tanpa Gravitasi",
    altTitle: "Zero Gravity Horizon",
    category: "Mirror",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Sci-Fi", "Adventure", "Action"],
    author: "Yuna Kang",
    artist: "Orbit Collective",
    rating: 4.6,
    views: 193800,
    releaseYear: 2026,
    latestChapter: 33,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Bumi terpecah menjadi ribuan pulau melayang pasca fenomena inversi gravitasi. Pilot kurir udara bernama Sora menjelajahi langit berbahaya untuk menghubungkan kembali koloni manusia.",
  },
  {
    slug: "rahasia-guild-pengrajin",
    title: "Rahasia Guild Pengrajin",
    altTitle: "Craftsman Guild Secret",
    category: "Mirror",
    type: "Manhwa",
    status: "Ongoing",
    genres: ["Fantasy", "Comedy", "Adventure"],
    author: "Ilham Ramadhan",
    artist: "Anvil Team",
    rating: 4.5,
    views: 185200,
    releaseYear: 2025,
    latestChapter: 61,
    chapterCount: 4,
    theme: "fantasy",
    synopsis:
      "Tanpa skill bertarung sama sekali, seorang pandai besi jenius menciptakan perlengkapan legendaris dengan efek pasif unik yang membuat para raja dan guild besar berebut jasanya.",
  },

  // 6 OneShot
  {
    slug: "surat-untuk-musim-semi",
    title: "Surat untuk Musim Semi",
    altTitle: "A Letter for Spring",
    category: "OneShot",
    type: "Manga",
    status: "Completed",
    genres: ["Romance", "Drama", "Slice of Life"],
    author: "Fumiko Arai",
    artist: "Fumiko Arai",
    rating: 4.8,
    views: 158900,
    releaseYear: 2026,
    latestChapter: 1,
    chapterCount: 1,
    theme: "slice",
    synopsis:
      "Sebuah kotak surat tua di halaman sekolah menyimpan sepuluh surat yang dikirim melintasi waktu setiap musim semi, mempertemukan dua sahabat lama di bawah pohon sakura yang sama.",
  },
  {
    slug: "detik-terakhir-sang-kiper",
    title: "Detik Terakhir Sang Kiper",
    altTitle: "Final Second of the Keeper",
    category: "OneShot",
    type: "Manga",
    status: "Completed",
    genres: ["Drama", "Action"],
    author: "Bima Nugraha",
    artist: "Bima Nugraha",
    rating: 4.5,
    views: 112400,
    releaseYear: 2025,
    latestChapter: 1,
    chapterCount: 1,
    theme: "action",
    synopsis:
      "Dalam adu penalti penentuan juara nasional di tengah hujan deras, seorang kiper cadangan harus menghadapi tendangan sahabat masa kecilnya yang kini membela tim rival.",
  },
  {
    slug: "bayi-naga-di-apartemen",
    title: "Bayi Naga di Apartemen",
    altTitle: "Baby Dragon in Apartment 402",
    category: "OneShot",
    type: "Manhwa",
    status: "Completed",
    genres: ["Comedy", "Fantasy", "Slice of Life"],
    author: "Mina Park",
    artist: "Mina Park",
    rating: 4.6,
    views: 174300,
    releaseYear: 2026,
    latestChapter: 1,
    chapterCount: 1,
    theme: "fantasy",
    synopsis:
      "Karyawan kantoran yang kelelahan memungut kadal bersayap dari kotak kardus di depan minimarketâ€”tanpa sadar makhluk itu bisa menyemburkan api setiap kali lapar.",
  },
  {
    slug: "kereta-malam-menuju-utara",
    title: "Kereta Malam Menuju Utara",
    altTitle: "Night Train to the North",
    category: "OneShot",
    type: "Manga",
    status: "Completed",
    genres: ["Mystery", "Horror", "Drama"],
    author: "Kazuo Tanabe",
    artist: "Kazuo Tanabe",
    rating: 4.4,
    views: 138600,
    releaseYear: 2025,
    latestChapter: 1,
    chapterCount: 1,
    theme: "slice",
    synopsis:
      "Penumpang gerbong nomor tujuh baru menyadari bahwa jam dinding kereta terus berputar mundur dan tidak ada satu pun stasiun yang tercantum di peta resmi.",
  },
  {
    slug: "tarian-pedang-bunga-sakura",
    title: "Tarian Pedang Bunga Sakura",
    altTitle: "Sakura Blossom Sword Dance",
    category: "OneShot",
    type: "Manhua",
    status: "Completed",
    genres: ["Action", "Romance", "Fantasy"],
    author: "Mei Lin",
    artist: "Red Petal",
    rating: 4.6,
    views: 165900,
    releaseYear: 2026,
    latestChapter: 1,
    chapterCount: 1,
    theme: "action",
    synopsis:
      "Dua pendekar dari perguruan yang saling bermusuhan dipertemukan dalam sebuah festival malam, berjanji menunda pertarungan mereka hingga kelopak bunga sakura terakhir gugur.",
  },
  {
    slug: "janji-di-bawah-komet",
    title: "Janji di Bawah Komet",
    altTitle: "Promise Beneath the Comet",
    category: "OneShot",
    type: "Manhwa",
    status: "Completed",
    genres: ["Sci-Fi", "Romance", "Drama"],
    author: "Arya Dewangga",
    artist: "Skyline Ink",
    rating: 4.7,
    views: 192100,
    releaseYear: 2026,
    latestChapter: 1,
    chapterCount: 1,
    theme: "fantasy",
    synopsis:
      "Saat komet biru melintasi langit setiap tujuh puluh tahun sekali, seorang astronom muda menerima transmisi radio misterius dari stasiun observasi yang telah lama ditinggalkan.",
  },
];

export const dummyComics: Comic[] = SEEDS.map((seed, index) => {
  const chapters =
    seed.category === "OneShot"
      ? buildOneShotChapter(
          seed.slug,
          seed.theme,
          new Date(2026, 11, 16 - index).toISOString().slice(0, 10)
        )
      : buildSeriesChapters(
          seed.slug,
          seed.latestChapter,
          seed.chapterCount,
          seed.theme,
          index
        );

  return {
    id: `comic-${index + 1}`,
    slug: seed.slug,
    title: seed.title,
    altTitle: seed.altTitle,
    synopsis: seed.synopsis,
    author: seed.author,
    artist: seed.artist,
    category: seed.category,
    type: seed.type,
    status: seed.status,
    genres: seed.genres,
    rating: seed.rating,
    views: seed.views,
    releaseYear: seed.releaseYear,
    updatedAt: chapters[0]?.publishedAt ?? "2026-12-16",
    featured: seed.featured,
    coverUrl: `/comics/covers/${seed.slug}.svg`,
    chapters,
  };
});

export const dummyBanners: Banner[] = [
  {
    id: "banner-1",
    imageUrl: "/ads/ads_1.png",
    href: "/about",
    alt: "IndiHome Paket Phoenix - Partner Resmi DiKOMIK",
    badge: "Sponsor",
  },
  {
    id: "banner-2",
    imageUrl: "/ads/ads_2.png",
    href: "/contact",
    alt: "Jalur Seleksi Rapor TUS Tel-U Surabaya",
    badge: "Partner",
  },
];
