import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const coversDir = path.join(rootDir, "public", "comics", "covers");
const pagesDir = path.join(rootDir, "public", "comics", "pages");

fs.mkdirSync(coversDir, { recursive: true });
fs.mkdirSync(pagesDir, { recursive: true });

const comicsMeta = [
  { slug: "bayangan-pedang-nirwana", title: "Bayangan Pedang Nirwana", type: "Manhwa", primary: "#1CBA9D", secondary: "#0E4B43", bg: "#061412", motif: "blade", genre: "Action • Fantasy" },
  { slug: "akademi-alkemis-bintang", title: "Akademi Alkemis Bintang", type: "Manga", primary: "#38BDF8", secondary: "#1E3A8A", bg: "#07101F", motif: "orb", genre: "Fantasy • Magic" },
  { slug: "koki-dungeon-jakarta", title: "Koki Dungeon Nusantara", type: "Manhwa", primary: "#F59E0B", secondary: "#9A3412", bg: "#170C05", motif: "flame", genre: "Comedy • Adventure" },
  { slug: "kronik-pemburu-waktu", title: "Kronik Pemburu Waktu", type: "Manhwa", primary: "#A855F7", secondary: "#4C1D95", bg: "#11081F", motif: "rings", genre: "Sci-Fi • Action" },
  { slug: "senja-di-stasiun-shibuya", title: "Senja di Stasiun Shibuya", type: "Manga", primary: "#FB7185", secondary: "#881337", bg: "#1A0810", motif: "sunset", genre: "Romance • Drama" },
  { slug: "raja-tombak-langit-kesembilan", title: "Raja Tombak Langit Kesembilan", type: "Manhua", primary: "#EF4444", secondary: "#7F1D1D", bg: "#190606", motif: "spear", genre: "Action • Martial Arts" },
  { slug: "arsitek-labirin-besi", title: "Arsitek Labirin Besi", type: "Manhwa", primary: "#2DD4BF", secondary: "#115E59", bg: "#051414", motif: "grid", genre: "Adventure • Mystery" },
  { slug: "detektif-neon-2099", title: "Detektif Neon 2099", type: "Manga", primary: "#22D3EE", secondary: "#0F172A", bg: "#040B16", motif: "city", genre: "Sci-Fi • Mystery" },
  { slug: "putri-taman-kaca", title: "Putri Taman Kaca", type: "Manhwa", primary: "#EC4899", secondary: "#831843", bg: "#190714", motif: "petal", genre: "Romance • Fantasy" },
  { slug: "penjinak-naga-terakhir", title: "Penjinak Naga Terakhir", type: "Manhwa", primary: "#F97316", secondary: "#7C2D12", bg: "#180A04", motif: "crest", genre: "Fantasy • Action" },
  { slug: "catatan-harian-toko-kopi", title: "Catatan Harian Toko Kopi", type: "Manga", primary: "#D97706", secondary: "#78350F", bg: "#150D05", motif: "cup", genre: "Slice of Life • Comedy" },
  { slug: "sumpah-ksatria-salju", title: "Sumpah Ksatria Salju", type: "Manhwa", primary: "#60A5FA", secondary: "#1E3A8A", bg: "#06101E", motif: "crystal", genre: "Action • Drama" },
  { slug: "kode-merah-stasiun-orbit", title: "Kode Merah Stasiun Orbit", type: "Manga", primary: "#34D399", secondary: "#065F46", bg: "#041610", motif: "orbit", genre: "Sci-Fi • Thriller" },
  { slug: "warisan-tabib-gunung-awan", title: "Warisan Tabib Gunung Awan", type: "Manhua", primary: "#10B981", secondary: "#064E3B", bg: "#05140E", motif: "mountain", genre: "Adventure • Drama" },
  { slug: "bisikan-rumah-tua-cempaka", title: "Bisikan Rumah Tua Cempaka", type: "Manhwa", primary: "#E11D48", secondary: "#4C0519", bg: "#140409", motif: "eye", genre: "Horror • Mystery" },
  { slug: "melodi-di-balik-hujan", title: "Melodi di Balik Hujan", type: "Manga", primary: "#818CF8", secondary: "#312E81", bg: "#090A1C", motif: "waves", genre: "Romance • Slice of Life" },
  { slug: "kebangkitan-necromancer-muda", title: "Kebangkitan Necromancer Muda", type: "Manhwa", primary: "#8B5CF6", secondary: "#3B0764", bg: "#0D0518", motif: "skull", genre: "Action • Fantasy" },
  { slug: "penjaga-menara-mercusuar", title: "Penjaga Menara Mercusuar", type: "Manga", primary: "#14B8A6", secondary: "#134E4A", bg: "#051312", motif: "beam", genre: "Mystery • Drama" },
  { slug: "petarung-jalanan-neo-seoul", title: "Petarung Jalanan Neo Seoul", type: "Manhwa", primary: "#F43F5E", secondary: "#881337", bg: "#16060B", motif: "bolt", genre: "Action • Drama" },
  { slug: "legenda-pedagang-rempah", title: "Legenda Pedagang Rempah", type: "Manhua", primary: "#EAB308", secondary: "#713F12", bg: "#161004", motif: "compass", genre: "Adventure • Comedy" },
  { slug: "penyihir-perpustakaan-terlarang", title: "Penyihir Perpustakaan Terlarang", type: "Manga", primary: "#C084FC", secondary: "#581C87", bg: "#12071D", motif: "book", genre: "Fantasy • Mystery" },
  { slug: "sang-pelari-maraton-senja", title: "Sang Pelari Maraton Senja", type: "Manga", primary: "#FB923C", secondary: "#7C2D12", bg: "#190C05", motif: "track", genre: "Drama • Slice of Life" },
  { slug: "dunia-tanpa-gravitasi", title: "Dunia Tanpa Gravitasi", type: "Manhwa", primary: "#06B6D4", secondary: "#164E63", bg: "#051318", motif: "planet", genre: "Sci-Fi • Adventure" },
  { slug: "rahasia-guild-pengrajin", title: "Rahasia Guild Pengrajin", type: "Manhwa", primary: "#1CBA9D", secondary: "#115E59", bg: "#061513", motif: "anvil", genre: "Fantasy • Comedy" },
  { slug: "surat-untuk-musim-semi", title: "Surat untuk Musim Semi", type: "Manga", primary: "#F472B6", secondary: "#831843", bg: "#1A0713", motif: "petal", genre: "Romance • Drama" },
  { slug: "detik-terakhir-sang-kiper", title: "Detik Terakhir Sang Kiper", type: "Manga", primary: "#22C55E", secondary: "#14532D", bg: "#05150B", motif: "net", genre: "Drama • Action" },
  { slug: "bayi-naga-di-apartemen", title: "Bayi Naga di Apartemen", type: "Manhwa", primary: "#FBBF24", secondary: "#78350F", bg: "#161004", motif: "flame", genre: "Comedy • Fantasy" },
  { slug: "kereta-malam-menuju-utara", title: "Kereta Malam Menuju Utara", type: "Manga", primary: "#6366F1", secondary: "#1E1B4B", bg: "#080818", motif: "rail", genre: "Mystery • Horror" },
  { slug: "tarian-pedang-bunga-sakura", title: "Tarian Pedang Bunga Sakura", type: "Manhua", primary: "#FB7185", secondary: "#9F1239", bg: "#19070D", motif: "blade", genre: "Action • Romance" },
  { slug: "janji-di-bawah-komet", title: "Janji di Bawah Komet", type: "Manhwa", primary: "#38BDF8", secondary: "#0C4A6E", bg: "#05111A", motif: "comet", genre: "Sci-Fi • Romance" },
];

function escapeXml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapTitle(title, maxLen = 17) {
  const words = title.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if ((current + " " + word).trim().length <= maxLen) {
      current = (current + " " + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function getMotifSvg(motif, primary, secondary) {
  switch (motif) {
    case "blade":
    case "spear":
      return `
        <path d="M430 140 L260 470 L295 495 L465 170 Z" fill="${primary}" opacity="0.88"/>
        <path d="M190 480 L340 410" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.7"/>
        <circle cx="300" cy="360" r="145" stroke="${primary}" stroke-width="2" stroke-dasharray="10 8" fill="none" opacity="0.45"/>
      `;
    case "orb":
    case "planet":
    case "orbit":
      return `
        <circle cx="300" cy="340" r="115" fill="url(#glow)" opacity="0.9"/>
        <ellipse cx="300" cy="340" rx="190" ry="52" transform="rotate(-18 300 340)" stroke="${primary}" stroke-width="4" fill="none" opacity="0.8"/>
        <circle cx="445" cy="295" r="14" fill="#FFFFFF" opacity="0.9"/>
      `;
    case "mountain":
    case "beam":
      return `
        <polygon points="80,520 245,250 400,520" fill="${secondary}" opacity="0.85"/>
        <polygon points="210,520 385,220 530,520" fill="${primary}" opacity="0.45"/>
        <circle cx="410" cy="185" r="46" fill="#FFFFFF" opacity="0.22"/>
      `;
    case "city":
    case "rail":
      return `
        <rect x="85" y="290" width="68" height="230" fill="${secondary}" opacity="0.9"/>
        <rect x="170" y="220" width="84" height="300" fill="${primary}" opacity="0.35"/>
        <rect x="275" y="260" width="76" height="260" fill="${secondary}" opacity="0.85"/>
        <rect x="370" y="190" width="95" height="330" fill="${primary}" opacity="0.55"/>
        <line x1="60" y1="520" x2="540" y2="520" stroke="${primary}" stroke-width="4"/>
      `;
    case "petal":
    case "sunset":
      return `
        <circle cx="300" cy="310" r="120" fill="${primary}" opacity="0.32"/>
        <path d="M300 200 C360 250 360 360 300 420 C240 360 240 250 300 200 Z" fill="${primary}" opacity="0.7"/>
        <path d="M210 290 C260 250 340 250 390 290 C340 340 260 340 210 290 Z" fill="#FFFFFF" opacity="0.28"/>
      `;
    case "comet":
    case "bolt":
      return `
        <path d="M470 150 L210 380 L280 390 L140 510 L355 340 L285 330 Z" fill="${primary}" opacity="0.85"/>
        <circle cx="445" cy="175" r="34" fill="#FFFFFF" opacity="0.8"/>
      `;
    default:
      return `
        <polygon points="300,170 430,320 300,470 170,320" fill="${secondary}" stroke="${primary}" stroke-width="5" opacity="0.85"/>
        <circle cx="300" cy="320" r="70" fill="${primary}" opacity="0.65"/>
        <circle cx="300" cy="320" r="120" stroke="#FFFFFF" stroke-width="1.5" stroke-dasharray="6 8" fill="none" opacity="0.45"/>
      `;
  }
}

for (const item of comicsMeta) {
  const lines = wrapTitle(item.title);
  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="48" y="${625 + idx * 44}" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="36" font-weight="800" fill="#FFFFFF" letter-spacing="0.4">${escapeXml(line)}</text>`
    )
    .join("\n");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${item.bg}"/>
      <stop offset="55%" stop-color="${item.secondary}"/>
      <stop offset="100%" stop-color="#060D0C"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="42%" r="52%">
      <stop offset="0%" stop-color="${item.primary}" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="${item.bg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bottomFade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#060D0C" stop-opacity="0"/>
      <stop offset="65%" stop-color="#060D0C" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#060D0C" stop-opacity="0.98"/>
    </linearGradient>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse">
      <circle cx="4" cy="4" r="1.5" fill="#FFFFFF" fill-opacity="0.08"/>
    </pattern>
  </defs>
  <rect width="600" height="800" fill="url(#bgGrad)"/>
  <rect width="600" height="800" fill="url(#dots)"/>
  <circle cx="300" cy="310" r="240" fill="url(#glow)"/>
  ${getMotifSvg(item.motif, item.primary, item.secondary)}
  <rect x="24" y="24" width="552" height="752" rx="18" fill="none" stroke="${item.primary}" stroke-opacity="0.32" stroke-width="2"/>
  <rect x="44" y="46" width="114" height="34" rx="8" fill="${item.primary}"/>
  <text x="101" y="69" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="800" fill="#060D0C">${escapeXml(item.type.toUpperCase())}</text>
  <text x="552" y="69" text-anchor="end" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" fill-opacity="0.72">DiKOMIK</text>
  <rect x="0" y="460" width="600" height="340" fill="url(#bottomFade)"/>
  <text x="48" y="576" font-family="system-ui, -apple-system, sans-serif" font-size="17" font-weight="700" fill="${item.primary}">${escapeXml(item.genre)}</text>
  ${titleSvg}
</svg>`;

  fs.writeFileSync(path.join(coversDir, `${item.slug}.svg`), svg, "utf8");
}

const pageThemes = [
  {
    key: "action",
    accent: "#1CBA9D",
    bg: "#091211",
    panels: [
      {
        sfx: "SLASH!!",
        bubbleA: "Jangan lengah! Gerbang dimensi mulai terbuka!",
        bubbleB: "Pedang ini akan membelah kegelapan!",
      },
      {
        sfx: "BOOM!!",
        bubbleA: "Kekuatan macam apa ini?! Tekanannya gila!",
        bubbleB: "Bertahanlah di posisimu!",
      },
      {
        sfx: "WUUUSH!",
        bubbleA: "Kecepatannya tidak terlihat oleh mata biasa!",
        bubbleB: "Sekarang giliranku menyerang balik.",
      },
      {
        sfx: "KLANG!",
        bubbleA: "Pertahananmu mulai retak!",
        bubbleB: "Belum berakhir... ini baru pemanasan!",
      },
      {
        sfx: "ZING!!",
        bubbleA: "Jurus Pedang Nirwana: Tebasan Bulan!",
        bubbleB: "Mustahil... dia menembus perisaiku!",
      },
      {
        sfx: "BERSAMBUNG",
        bubbleA: "Bayangan di balik tahta akhirnya menampakkan diri...",
        bubbleB: "Nantikan pertarungan sesungguhnya di chapter berikutnya!",
      },
    ],
  },
  {
    key: "fantasy",
    accent: "#38BDF8",
    bg: "#08101C",
    panels: [
      {
        sfx: "SHIMMER~",
        bubbleA: "Lingkaran sihir kuno ini kembali bersinar setelah seribu tahun.",
        bubbleB: "Berhati-hatilah, mananya sangat padat.",
      },
      {
        sfx: "FWOOSH!",
        bubbleA: "Kristal elemen memilih pemilik barunya!",
        bubbleB: "Cahaya itu... berasal dari menara utara!",
      },
      {
        sfx: "TING!",
        bubbleA: "Ramuan alkimia peringkat emas akhirnya sempurna.",
        bubbleB: "Dengan ini kita bisa menyelamatkan seluruh akademi.",
      },
      {
        sfx: "ROAAAR!",
        bubbleA: "Naga penjaga gerbang bangun dari tidurnya!",
        bubbleB: "Tenang, dia mengenali simbol di jubahmu.",
      },
      {
        sfx: "GLOW...",
        bubbleA: "Langit malam terbuka memperlihatkan rasi bintang baru.",
        bubbleB: "Ramalan itu benar-benar menjadi kenyataan.",
      },
      {
        sfx: "BERSAMBUNG",
        bubbleA: "Pintu rahasia perpustakaan terlarang perlahan terbuka.",
        bubbleB: "Petualangan baru dimulai di halaman selanjutnya!",
      },
    ],
  },
  {
    key: "slice",
    accent: "#FB7185",
    bg: "#160B11",
    panels: [
      {
        sfx: "KLING~",
        bubbleA: "Selamat datang! Mau pesan kopi hangat atau matcha hari ini?",
        bubbleB: "Satu americano dingin seperti biasa, ya.",
      },
      {
        sfx: "SRRRP...",
        bubbleA: "Hujan sore ini turun lebih deras dari perkiraan.",
        bubbleB: "Untung kita sempat berteduh di sini.",
      },
      {
        sfx: "TAP TAP",
        bubbleA: "Aku menemukan surat lama di dalam buku catatanmu.",
        bubbleB: "Eh?! Kupikir surat itu sudah hilang sejak musim lalu!",
      },
      {
        sfx: "HAHAHA!",
        bubbleA: "Ternyata masakan rahasia dapur ini seenak itu!",
        bubbleB: "Tentu saja, resep turun-temurun tidak pernah bohong.",
      },
      {
        sfx: "HENING...",
        bubbleA: "Lampu kota mulai menyala satu per satu di balik jendela.",
        bubbleB: "Terima kasih sudah menemaniku hari ini.",
      },
      {
        sfx: "BERSAMBUNG",
        bubbleA: "Senja perlahan berganti malam yang tenang.",
        bubbleB: "Sampai jumpa di kisah hangat chapter berikutnya!",
      },
    ],
  },
];

for (const theme of pageThemes) {
  theme.panels.forEach((panel, index) => {
    const pageNum = index + 1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200">
  <defs>
    <linearGradient id="pBg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${theme.bg}"/>
      <stop offset="100%" stop-color="#050808"/>
    </linearGradient>
    <linearGradient id="panelSky" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="#0D1615"/>
    </linearGradient>
  </defs>
  <rect width="800" height="1200" fill="url(#pBg)"/>

  <!-- Panel 1: Establishing scene -->
  <rect x="36" y="36" width="728" height="350" rx="10" fill="url(#panelSky)" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="4"/>
  <path d="M56 350 L230 190 L410 350 Z" fill="#060D0C" opacity="0.75"/>
  <path d="M320 350 L530 150 L740 350 Z" fill="${theme.accent}" opacity="0.24"/>
  <circle cx="620" cy="125" r="46" fill="${theme.accent}" opacity="0.4"/>
  <rect x="58" y="58" width="380" height="72" rx="20" fill="#FFFFFF"/>
  <text x="80" y="90" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#060D0C">${escapeXml(panel.bubbleA.slice(0, 42))}</text>
  <text x="80" y="114" font-family="system-ui, -apple-system, sans-serif" font-size="16" font-weight="700" fill="#060D0C">${escapeXml(panel.bubbleA.slice(42))}</text>

  <!-- Panel 2 Left: Action close-up -->
  <rect x="36" y="408" width="352" height="370" rx="10" fill="#101B1A" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="4"/>
  <line x1="50" y1="430" x2="360" y2="750" stroke="${theme.accent}" stroke-width="6" opacity="0.45"/>
  <line x1="360" y1="430" x2="50" y2="750" stroke="${theme.accent}" stroke-width="3" opacity="0.35"/>
  <circle cx="212" cy="590" r="88" fill="${theme.accent}" opacity="0.22" stroke="${theme.accent}" stroke-width="3"/>
  <text x="212" y="605" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="40" font-weight="900" fill="#FFFFFF" letter-spacing="2">${escapeXml(panel.sfx)}</text>

  <!-- Panel 3 Right: Character reaction -->
  <rect x="412" y="408" width="352" height="370" rx="10" fill="#0D1615" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="4"/>
  <circle cx="588" cy="545" r="64" fill="#FFFFFF" opacity="0.14"/>
  <path d="M500 755 C500 660 676 660 676 755 Z" fill="#FFFFFF" opacity="0.18"/>
  <rect x="434" y="432" width="308" height="68" rx="18" fill="#FFFFFF"/>
  <text x="454" y="463" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="700" fill="#060D0C">${escapeXml(panel.bubbleB.slice(0, 35))}</text>
  <text x="454" y="485" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="700" fill="#060D0C">${escapeXml(panel.bubbleB.slice(35))}</text>

  <!-- Panel 4 Bottom: Wide dramatic panel -->
  <rect x="36" y="800" width="728" height="340" rx="10" fill="#0B1312" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="4"/>
  <path d="M36 1050 Q260 920 460 1030 T764 960 L764 1140 L36 1140 Z" fill="${theme.accent}" opacity="0.24"/>
  <path d="M120 900 L680 900" stroke="#FFFFFF" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="10 8"/>
  <text x="400" y="965" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="800" fill="#FFFFFF" fill-opacity="0.9">DiKOMIK Reader • Halaman ${pageNum}</text>
  <text x="400" y="1000" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="600" fill="${theme.accent}">Gunakan mode Webtoon atau Satu Halaman • Panah Kiri/Kanan untuk navigasi</text>

  <text x="400" y="1176" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700" fill="#FFFFFF" fill-opacity="0.45">- ${pageNum} / 6 -</text>
</svg>`;
    fs.writeFileSync(path.join(pagesDir, `${theme.key}-${pageNum}.svg`), svg, "utf8");
  });
}

console.log(`Generated ${comicsMeta.length} covers and ${pageThemes.length * 6} reader pages.`);
