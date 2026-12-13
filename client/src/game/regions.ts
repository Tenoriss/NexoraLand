export interface RegionContent {
  id: string;
  name: string;
  tagline: string;
  discoveryName: string;
  discoveryPosition: [number, number];
  lessonTitle: string;
  description: string;
  facts: { title: string; text: string }[];
  quiz: {
    question: string;
    options: string[];
    answer: number;
    explanation: string;
  };
  theme: {
    sky: string;
    fog: string;
    ground: string;
    water: string;
    cliff: string;
    hemisphere: string;
  };
}

export const REGION_CONTENT: Record<string, RegionContent> = {
  caldera: {
    id: 'caldera',
    name: 'Caldera Citadel',
    tagline: 'Benteng batu di jantung gunung berapi',
    discoveryName: 'Kristal Obsidian',
    discoveryPosition: [-9, -10],
    lessonTitle: 'Panas Bumi dan Batuan Vulkanik',
    description: 'Kaldera terbentuk ketika ruang magma kosong dan permukaan di atasnyalongsor. Di sekitar benteng ini, pelajarilah bagaimana aktivitas vulkanik membentuk tanah baru sekaligus menjadi sumber energi.',
    facts: [
      { title: 'Batuan beku', text: 'Lava yang mendingin cepat membentuk batuan seperti obsidian dan basal.' },
      { title: 'Panas bumi', text: 'Uap dari reservoir bawah tanah dapat memutar turbin untuk menghasilkan listrik.' },
      { title: 'Amati dengan aman', text: 'Gunung api dipantau memakai seismograf, sensor gas, dan pengamatan visual.' },
    ],
    quiz: {
      question: 'Energi terbarukan yang memanfaatkan uap dari dalam bumi disebut…',
      options: ['Energi surya', 'Energi panas bumi', 'Energi angin', 'Energi pasang surut'],
      answer: 1,
      explanation: 'Panas bumi memakai uap atau air panas dari reservoir bawah tanah untuk menghasilkan energi.',
    },
    theme: { sky: '#DDB7A4', fog: '#DDB7A4', ground: '#8B8058', water: '#548C9C', cliff: '#8A6753', hemisphere: '#A68B68' },
  },
  candy: {
    id: 'candy',
    name: 'Candy Cane Isle',
    tagline: 'Pulau permen untuk belajar perubahan wujud',
    discoveryName: 'Permen Prisma',
    discoveryPosition: [9, -9],
    lessonTitle: 'Kalor dan Perubahan Wujud Benda',
    description: 'Aroma manis menyelimuti pulau ini. Di balik warna-warni permennya, terdapat pelajaran tentang kalor, titik leleh, dan cara materi berubah bentuk.',
    facts: [
      { title: 'Mencair', text: 'Benda padat menyerap kalor dan berubah menjadi cair ketika mencapai titik lelehnya.' },
      { title: 'Membeku', text: 'Cairan melepaskan kalor ke lingkungan dan berubah menjadi padat.' },
      { title: 'Menguap', text: 'Pemanasan membuat partikel bergerak lebih cepat hingga sebagian lepas menjadi gas.' },
    ],
    quiz: {
      question: 'Mengapa permen padat dapat menjadi lunak dan meleleh saat dipanaskan?',
      options: ['Karena kehilangan massa', 'Karena menyerap kalor', 'Karena berubah menjadi logam', 'Karena mengeluarkan cahaya'],
      answer: 1,
      explanation: 'Kalor menambah energi partikel sehingga susunan padat permen melunak lalu mencair.',
    },
    theme: { sky: '#F4C9D4', fog: '#F4C9D4', ground: '#9BC47B', water: '#67B7C7', cliff: '#C58D87', hemisphere: '#8FB46B' },
  },
  violet: {
    id: 'violet',
    name: 'Violet Spore Grove',
    tagline: 'Hutan jamur ungu dengan siklus hidup menakjubkan',
    discoveryName: 'Spora Berpendar',
    discoveryPosition: [-14, 0],
    lessonTitle: 'Pengurai dan Daur Ulang Alam',
    description: 'Spora ungu beterbangan di antara pepohonan. Jamur di hutan ini memperlihatkan peran penting pengurai dalam mengembalikan unsur hara ke tanah.',    facts: [
      { title: 'Pengurai', text: 'Jamur menguraikan sisa organisme menjadi zat yang lebih sederhana.' },
      { title: 'Jaring kehidupan', text: 'Unsur hara hasil penguraian dipakai kembali oleh tumbuhan untuk tumbuh.' },
      { title: 'Spora', text: 'Jamur berkembang biak menggunakan spora mikroskopis yang tersebar oleh angin dan air.' },
    ],
    quiz: {
      question: 'Apa peran utama jamur dalam ekosistem hutan?',
      options: ['Menghasilkan cahaya', 'Menguraikan sisa organisme', 'Menahan seluruh air hujan', 'Menjadi predator terbesar'],
      answer: 1,
      explanation: 'Jamur adalah pengurai yang mengembalikan unsur hara dari sisa organisme ke lingkungan.',
    },
    theme: { sky: '#C8B8DC', fog: '#C8B8DC', ground: '#71845F', water: '#658FA9', cliff: '#76657E', hemisphere: '#7F708B' },
  },
  palm: {
    id: 'palm',
    name: 'Palm Cove Hut',
    tagline: 'Teluk teduh untuk mengenal ekosistem pesisir',
    discoveryName: 'Kerang Nusantara',
    discoveryPosition: [11, 8],
    lessonTitle: 'Pesisir, Mangrove, dan Abrasi',
    description: 'Gubuk kecil berdiri di antara pohon palma. Dari teluk ini, kamu dapat belajar bagaimana tumbuhan pesisir melindungi pantai dan menjadi rumah bagi banyak hewan.',
    facts: [
      { title: 'Akar mangrove', text: 'Akar yang rapat mengurangi energi gelombang dan menahan sedimen.' },
      { title: 'Nursery', text: 'Perairan mangrove menjadi tempat berlindung dan bertumbuh bagi ikan muda.' },
      { title: 'Jaga pantai', text: 'Sampah plastik dapat merusak habitat; kurangi, gunakan ulang, dan daur ulang.' },
    ],
    quiz: {
      question: 'Bagaimana mangrove membantu melindungi garis pantai?',
      options: ['Membuat air laut asin', 'Menahan sedimen dan mengurangi energi gelombang', 'Menghentikan seluruh angin', 'Mengubah pasir menjadi batu'],
      answer: 1,
      explanation: 'Jaringan akar mangrove memperlambat aliran air, menjebak sedimen, dan mengurangi abrasi.',
    },
    theme: { sky: '#A9DDE0', fog: '#A9DDE0', ground: '#8EB46C', water: '#3FA7B8', cliff: '#B79B6B', hemisphere: '#87A967' },
  },
  mossy: {
    id: 'mossy',
    name: 'Mossy Ruins',
    tagline: 'Reruntuhan lumut yang menyimpan cerita masa lalu',
    discoveryName: 'Tablet Lumut',
    discoveryPosition: [-13, 6],
    lessonTitle: 'Artefak dan Kerja Arkeolog',
    description: 'Pilar-pilar tua ditutupi lumut. Setiap artefak menyimpan petunjuk tentang kehidupan manusia dahulu, tetapi hanya jika diamati dan dicatat dengan teliti.',
    facts: [
      { title: 'Observasi', text: 'Arkeolog mencatat bentuk, bahan, lokasi, dan lapisan tanah tempat temuan berada.' },
      { title: 'Konteks', text: 'Benda yang dipindahkan tanpa catatan kehilangan banyak informasi sejarahnya.' },
      { title: 'Pelestarian', text: 'Temuan dibersihkan dan disimpan dengan metode khusus agar tidak rusak.' },
    ],
    quiz: {
      question: 'Apa langkah awal yang paling tepat ketika menemukan artefak?',
      options: ['Langsung menjualnya', 'Mengamati dan mencatat lokasinya', 'Mengecatnya', 'Mematahkannya menjadi kecil'],
      answer: 1,
      explanation: 'Dokumentasi lokasi dan kondisi awal menjaga konteks sejarah artefak.',
    },
    theme: { sky: '#B9C8B0', fog: '#B9C8B0', ground: '#7E9563', water: '#65949B', cliff: '#777768', hemisphere: '#77846A' },
  },
  sunstone: {
    id: 'sunstone',
    name: 'Sunstone Highlands',
    tagline: 'Dataran tinggi cahaya dan energi surya',
    discoveryName: 'Serpih Sunstone',
    discoveryPosition: [3, -13],
    lessonTitle: 'Cahaya Matahari Menjadi Listrik',
    description: 'Dataran tinggi ini menerima cahaya matahari sepanjang hari. Kristal sunstone menjadi penanda tempat belajar tentang energi surya dan perubahan energi.',
    facts: [
      { title: 'Fotovoltaik', text: 'Sel surya mengubah energi cahaya menjadi energi listrik.' },
      { title: 'Terbarukan', text: 'Matahari menyediakan energi yang terus tersedia dalam skala waktu manusia.' },
      { title: 'Penyimpanan', text: 'Baterai menyimpan listrik agar dapat digunakan saat malam atau mendung.' },
    ],
    quiz: {
      question: 'Perangkat yang mengubah cahaya matahari langsung menjadi listrik adalah…',
      options: ['Panel surya', 'Kincir angin', 'Termometer', 'Seismograf'],
      answer: 0,
      explanation: 'Panel surya berisi sel fotovoltaik yang menghasilkan listrik ketika terkena cahaya.',
    },
    theme: { sky: '#F2D6A2', fog: '#F2D6A2', ground: '#B5A45D', water: '#629EAC', cliff: '#A77B4E', hemisphere: '#B4995D' },
  },
  savannah: {
    id: 'savannah',
    name: 'Emerald Savannah',
    tagline: 'Padang hijau tempat membaca rantai makanan',
    discoveryName: 'Biji Zamrud',
    discoveryPosition: [-10, 9],
    lessonTitle: 'Produsen, Konsumen, dan Pengurai',
    description: 'Rerumputan membentang di bawah pohon-pohon rendah. Setiap makhluk di padang ini terhubung melalui aliran energi yang disebut rantai makanan.',
    facts: [
      { title: 'Produsen', text: 'Tumbuhan membuat makanan melalui fotosintesis menggunakan cahaya matahari.' },
      { title: 'Konsumen', text: 'Herbivor memakan tumbuhan, sedangkan karnivor memangsa hewan lain.' },
      { title: 'Keseimbangan', text: 'Perubahan satu populasi dapat memengaruhi seluruh jaring-jaring makanan.' },
    ],
    quiz: {
      question: 'Mengapa tumbuhan disebut produsen dalam rantai makanan?',
      options: ['Karena selalu terbesar', 'Karena membuat makanan melalui fotosintesis', 'Karena memakan hewan', 'Karena tidak membutuhkan energi'],
      answer: 1,
      explanation: 'Tumbuhan mengubah energi cahaya menjadi makanan dan menjadi dasar aliran energi ekosistem.',
    },
    theme: { sky: '#C4DFC0', fog: '#C4DFC0', ground: '#91AC56', water: '#67A6A6', cliff: '#8E8355', hemisphere: '#95A85E' },
  },
  ruby: {
    id: 'ruby',
    name: 'Ruby Crystal Caves',
    tagline: 'Gua kristal merah dengan pelajaran mineral',
    discoveryName: 'Rubi Pertama',
    discoveryPosition: [8, 15],
    lessonTitle: 'Mineral, Kristal, dan kekerasan',
    description: 'Cahaya merah memantul dari dinding gua. Kristal di tempat ini tersusun dari pola atom teratur yang menentukan bentuk dan sifat mineral.',
    facts: [
      { title: 'Kisi kristal', text: 'Atom mineral tersusun berulang dalam pola tiga dimensi yang teratur.' },
      { title: 'Warna', text: 'Unsur jejak dan cacat kisi dapat membuat mineral yang sama tampak berbeda.' },
      { title: 'Kekerasan', text: 'Skala Mohs membandingkan ketahanan mineral terhadap goresan.' },
    ],
    quiz: {
      question: 'Apa yang membuat susunan atom dalam kristal istimewa?',
      options: ['Selalu bergerak acak', 'Tersusun dalam pola teratur dan berulang', 'Tidak memiliki massa', 'Hanya ada pada malam hari'],
      answer: 1,
      explanation: 'Kristal memiliki kisi atom dengan pola yang teratur dan berulang.',
    },
    theme: { sky: '#C5A9BB', fog: '#C5A9BB', ground: '#7C735F', water: '#667F9D', cliff: '#715665', hemisphere: '#896E7B' },
  },
};

export function getRegionContent(id?: string | null) {
  return REGION_CONTENT[id || ''] || REGION_CONTENT.caldera;
}