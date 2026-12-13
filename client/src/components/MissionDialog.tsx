import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Award, BookOpen, Brain, CheckCircle2, ChevronRight, Cpu, Database, Keyboard, Lightbulb, Monitor, RotateCcw, ShieldCheck, XCircle } from 'lucide-react';
import { Button, Badge, Modal } from './ui';
import { Mission } from '../lib/api';

const quizQuestions = [
  {
    question: 'Kamu menerima pesan: “Akunmu akan dihapus dalam 10 menit. Klik tautan ini sekarang!” Apa yang harus kamu lakukan?',
    options: ['Segera klik sebelum akun dihapus', 'Periksa pengirim dan buka aplikasi atau situs resmi secara langsung', 'Teruskan ke semua teman', 'Balas dengan kata sandi untuk verifikasi identitas'],
    answer: 1,
    explanation: 'Rasa urgensi adalah trik phishing yang umum. Buka layanan resmi sendiri, jangan mengikuti tautan yang tidak diharapkan.',
  },
  {
    question: 'Kata sandi mana yang paling kuat?',
    options: ['password123', 'Tanggal lahirmu', 'Frasa sandi panjang dan unik dengan campuran jenis karakter', 'Kata sandi yang sama untuk semua akun'],
    answer: 2,
    explanation: 'Frasa sandi yang panjang dan unik lebih sulit ditebak. Gunakan pengelola kata sandi dan aktifkan autentikasi multifaktor jika tersedia.',
  },
  {
    question: 'Informasi apa yang tidak boleh dibagikan secara terbuka?',
    options: ['Genre gim favoritmu', 'Alamat rumah dan kode keamanan sekali pakai', 'Skor tertinggi', 'Lokasi pulau favoritmu'],
    answer: 1,
    explanation: 'Alamat rumah, nomor identitas, dan kode sekali pakai bersifat pribadi. Jangan pernah membagikan kode sekali pakai kepada siapa pun.',
  },
  {
    question: 'Sebuah surel tampak berasal dari sekolahmu, tetapi meminta kata sandi melalui formulir asing. Apa kemungkinan terbesarnya?',
    options: ['Upaya phishing', 'Tugas rumah biasa', 'Pembaruan perangkat lunak', 'Hadiah gim'],
    answer: 0,
    explanation: 'Penyerang dapat meniru logo dan nama yang dikenal. Verifikasi permintaan melalui saluran sekolah yang tepercaya.',
  },
  {
    question: 'Kebiasaan paling aman saat memakai Wi-Fi publik?',
    options: ['Menonaktifkan semua pengaturan keamanan', 'Menggunakannya untuk semua transaksi sensitif', 'Hindari aktivitas sensitif atau gunakan VPN tepercaya dan situs HTTPS', 'Membagikan kata sandi jaringan secara terbuka'],
    answer: 2,
    explanation: 'Utamakan koneksi tepercaya untuk aktivitas sensitif. HTTPS, perangkat lunak yang diperbarui, dan VPN tepercaya menambah perlindungan di Wi-Fi publik.',
  },
];

const ipoLessons = {
  input: {
    icon: Keyboard,
    title: 'Masukan · Data masuk',
    text: 'Masukan adalah data atau instruksi yang dimasukkan ke sistem. Papan ketik, pemindai, sensor, dan formulir dapat menjadi perangkat masukan.',
    example: 'Contoh: seorang siswa mengetik namanya pada formulir pendaftaran.',
  },
  process: {
    icon: Cpu,
    title: 'Proses · Data diolah',
    text: 'Pemrosesan mengatur, menghitung, membandingkan, atau mengubah masukan menjadi sesuatu yang bermakna.',
    example: 'Contoh: sistem memvalidasi nama dan menyimpannya ke basis data pemain.',
  },
  output: {
    icon: Monitor,
    title: 'Keluaran · Informasi keluar',
    text: 'Keluaran adalah hasil berguna yang diberikan sistem—melalui layar, pengeras suara, atau laporan cetak.',
    example: 'Contoh: gim menampilkan “Selamat datang, Nara!” pada layar pulau.',
  },
};

export interface RemoteQuizSnapshot {
  source: 'mission' | 'event';
  title: string;
  question: string;
  options: string[];
  selected: number | null;
  secondsLeft?: number;
}

export function MissionDialog({
  mission,
  station,
  ipoFound,
  atLocation,
  onClose,
  onComplete,
  onQuizChange,
}: {
  mission: Mission;
  station?: 'input' | 'process' | 'output' | null;
  ipoFound: Set<string>;
  atLocation: boolean;
  onClose: () => void;
  onComplete: (mission: Mission, score: number, evidence?: string[]) => Promise<void>;
  onQuizChange?: (quiz: RemoteQuizSnapshot | null) => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [finished, setFinished] = useState(false);
  const completed = mission.player_status === 'completed';
  const question = quizQuestions[questionIndex];
  const score = Math.round((correctAnswers / quizQuestions.length) * 100);

  useEffect(() => {
    setQuestionIndex(0);
    setSelectedAnswer(null);
    setCorrectAnswers(0);
    setFinished(false);
    setSubmitting(false);
  }, [mission.id]);

  useEffect(() => {
    if (!onQuizChange) return;
    if (mission.mission_code === 'cyber-guardian' && !finished) {
      onQuizChange({
        source: 'mission',
        title: `${mission.title} · ${questionIndex + 1}/${quizQuestions.length}`,
        question: question.question,
        options: question.options,
        selected: selectedAnswer,
      });
    } else {
      onQuizChange(null);
    }
    return () => onQuizChange(null);
  }, [mission.mission_code, mission.title, finished, questionIndex, question.question, question.options, selectedAnswer, onQuizChange]);

  async function complete(value: number, evidence?: string[]) {
    if (submitting) return;
    setSubmitting(true);
    try {
      await onComplete(mission, value, evidence);
    } finally {
      setSubmitting(false);
    }
  }

  function answer(index: number) {
    if (selectedAnswer !== null) return;
    setSelectedAnswer(index);
    if (index === question.answer) setCorrectAnswers((value) => value + 1);
  }

  function nextQuestion() {
    if (questionIndex === quizQuestions.length - 1) {
      setFinished(true);
      return;
    }
    setQuestionIndex((value) => value + 1);
    setSelectedAnswer(null);
  }

  const stationLesson = station ? ipoLessons[station] : null;
  const StationIcon = stationLesson?.icon || Keyboard;
  const allIpoFound = ['input', 'process', 'output'].every((item) => ipoFound.has(item));

  return (
    <Modal open onClose={onClose} title={mission.title} maxWidth={mission.mission_code === 'cyber-guardian' ? 'max-w-3xl' : 'max-w-2xl'}>
      <div className="p-6 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Badge>{mission.location}</Badge>
          <Badge className="bg-lime/50 text-lime-dark"><Award size={12} /> {mission.reward_xp} XP</Badge>
          {completed && <Badge className="bg-green-100 text-green-700"><CheckCircle2 size={12} /> Selesai · {mission.player_score}</Badge>}
        </div>

        {!atLocation && !completed && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#E8C77B] bg-[#FFF7E5] p-4 text-xs leading-5 text-[#765315]">
            <BookOpen size={17} className="mt-0.5 shrink-0" />
            <span><strong>Pratinjau misi.</strong> Pergi ke {mission.location} dan berinteraksilah dengan objek misi untuk menyelesaikan aktivitas ini.</span>
          </div>
        )}

        {mission.mission_code === 'data-explorer' && (
          <div>
            <div className="mb-6 grid place-items-center rounded-[1.75rem] bg-gradient-to-br from-teal-mist to-[#F4E8C8] py-8">
              <span className="grid h-20 w-20 animate-float place-items-center rounded-3xl bg-teal text-lime shadow-button"><Database size={38} /></span>
            </div>
            <h3 className="font-display text-3xl text-teal-dark">Dari data mentah menjadi informasi berguna</h3>
            <p className="mt-3 text-sm leading-6 text-teal-dark/65">Kristal Data memuat ribuan pengamatan pulau. Sendirian, setiap pengamatan hanyalah <strong>data</strong>. Setelah disusun dan diberi konteks, pengamatan itu menjadi <strong>informasi</strong> yang dapat kita gunakan.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { icon: Database, title: 'Kumpulkan', text: 'Kumpulkan data akurat dari formulir, sensor, dan pengamatan.' },
                { icon: Brain, title: 'Susun', text: 'Susun dan validasi data agar dapat dikelola secara andal.' },
                { icon: Lightbulb, title: 'Gunakan', text: 'Ubah informasi menjadi keputusan, layanan, dan pengetahuan.' },
              ].map(({ icon: Icon, title, text }) => (
                <div key={title} className="rounded-2xl border border-teal/10 bg-[#F7FAFA] p-4">
                  <Icon size={20} className="mb-3 text-teal" />
                  <h4 className="font-display text-xl text-teal-dark">{title}</h4>
                  <p className="mt-1 text-xs leading-5 text-teal-dark/55">{text}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-2xl border-l-4 border-teal-bright bg-teal-mist/60 p-4 text-xs leading-5 text-teal-dark/70">
              <strong className="text-teal-dark">Contoh di pulau:</strong> “24°C” adalah data. “Hari ini 24°C, dua derajat lebih dingin dari kemarin” adalah informasi yang membantu merencanakan ekspedisi.
            </div>
<Button
              className="mt-6 w-full"
              size="lg"
              data-remote-ok="true"
              onClick={() => completed ? onClose() : complete(100)}
              disabled={submitting || (!completed && !atLocation)}
            >
              {submitting
                ? 'Menyimpan penemuan…'
                : completed
                  ? 'Tutup ulasan'
                  : !atLocation
                    ? 'Kunjungi Pusat Informasi untuk menyelesaikan'
                    : <>Saya paham — selesaikan misi <CheckCircle2 size={18} /></>}
            </Button>
          </div>
        )}

        {mission.mission_code === 'input-process-output' && (
          <div>
            {stationLesson && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mb-6 rounded-[1.5rem] bg-teal-mist/70 p-5">
                <div className="flex items-start gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal text-white"><StationIcon size={24} /></span>
                  <div>
                    <h3 className="font-display text-2xl text-teal-dark">{stationLesson.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-teal-dark/65">{stationLesson.text}</p>
                    <p className="mt-2 text-xs font-bold text-teal">{stationLesson.example}</p>
                  </div>
                </div>
              </motion.div>
            )}
            <h3 className="font-display text-2xl text-teal-dark">Penemuan IPO-mu</h3>
            <p className="mt-1 text-xs text-teal-dark/55">Kunjungi ketiga stasiun di Hutan Inovasi. Setiap interaksi wajib dilakukan.</p>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {(['input', 'process', 'output'] as const).map((item) => {
                const found = ipoFound.has(item);
                const Icon = ipoLessons[item].icon;
                return (
                  <div key={item} className={`rounded-2xl border-2 p-4 text-center ${found ? 'border-teal bg-teal-mist' : 'border-dashed border-teal/15 bg-white'}`}>
                    <Icon className={`mx-auto ${found ? 'text-teal' : 'text-teal-dark/25'}`} />
                    <p className="mt-2 font-display text-lg text-teal-dark">{{ input: 'Masukan', process: 'Proses', output: 'Keluaran' }[item]}</p>
                    <p className="font-mono text-[8px] uppercase tracking-wider text-teal-dark/45">{found ? 'Ditemukan' : 'Belum ditemukan'}</p>
                  </div>
                );
              })}
            </div>
            {allIpoFound ? (
              <div className="mt-5 rounded-2xl bg-lime/40 p-4 text-sm leading-6 text-teal-dark">
                <strong>Sistem lengkap!</strong> Masukan menjadi keluaran melalui proses. Ketiga tahap ini mengubah data mentah menjadi informasi berguna.
              </div>
            ) : null}
            <Button className="mt-6 w-full" size="lg" data-remote-ok="true" disabled={!allIpoFound || submitting} onClick={() => complete(100, ['input', 'process', 'output'])}>
              {allIpoFound ? (submitting ? 'Menyimpan progres…' : 'Selesaikan Misi IPO') : `Temukan ${3 - ipoFound.size} stasiun lagi`}
              {allIpoFound && <CheckCircle2 size={18} />}
            </Button>
          </div>
        )}

        {mission.mission_code === 'cyber-guardian' && (
          <div>
            {!finished ? (
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-teal">Pertanyaan {questionIndex + 1} dari {quizQuestions.length}</p>
                  <p className="font-mono text-[10px] text-teal-dark/45">Skor: {correctAnswers * 20}</p>
                </div>
                <div className="mb-6 h-2 overflow-hidden rounded-full bg-teal-mist">
                  <motion.div className="h-full rounded-full bg-teal" animate={{ width: `${((questionIndex + (selectedAnswer !== null ? 1 : 0)) / quizQuestions.length) * 100}%` }} />
                </div>
                <h3 className="font-display text-2xl leading-snug text-teal-dark sm:text-3xl">{question.question}</h3>
                <div className="mt-5 grid gap-3">
                  {question.options.map((option, index) => {
                    const selected = selectedAnswer === index;
                    const correct = index === question.answer;
                    const reveal = selectedAnswer !== null;
                    return (
                      <button
                        key={option}
                        data-remote-answer={index}
                        onClick={() => answer(index)}
                        disabled={reveal}
                        className={`flex items-center gap-3 rounded-2xl border-2 p-4 text-left text-sm transition ${
                          reveal && correct
                            ? 'border-green-500 bg-green-50 text-green-800'
                            : reveal && selected
                              ? 'border-red-400 bg-red-50 text-red-700'
                              : selected
                                ? 'border-teal bg-teal-mist'
                                : 'border-teal/10 bg-white hover:border-teal/40 hover:bg-teal-mist/30'
                        }`}
                      >
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full font-mono text-xs ${reveal && correct ? 'bg-green-500 text-white' : reveal && selected ? 'bg-red-400 text-white' : 'bg-teal-mist text-teal'}`}>
                          {String.fromCharCode(65 + index)}
                        </span>
                        <span className="flex-1">{option}</span>
                        {reveal && correct && <CheckCircle2 size={19} />}
                        {reveal && selected && !correct && <XCircle size={19} />}
                      </button>
                    );
                  })}
                </div>
                {selectedAnswer !== null && (
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
                    <div className={`rounded-2xl p-4 text-sm leading-6 ${selectedAnswer === question.answer ? 'bg-green-50 text-green-800' : 'bg-[#FFF5E7] text-[#82531B]'}`}>
                      <strong>{selectedAnswer === question.answer ? 'Benar! ' : 'Belum tepat. '}</strong>{question.explanation}
                    </div>
                    <Button className="mt-4 w-full" data-remote-ok="true" onClick={nextQuestion}>
                      {questionIndex === quizQuestions.length - 1 ? 'Lihat hasil' : 'Pertanyaan berikutnya'} <ChevronRight size={18} />
                    </Button>
                  </motion.div>
                )}
              </div>
            ) : (
              <div className="text-center">
                <span className={`mx-auto grid h-24 w-24 place-items-center rounded-full ${score >= 80 ? 'bg-lime text-teal-dark' : 'bg-teal-mist text-teal'}`}>
                  <ShieldCheck size={45} />
                </span>
                <p className="mt-5 font-mono text-[10px] uppercase tracking-[.25em] text-teal">Asesmen siber selesai</p>
                <h3 className="font-display mt-2 text-5xl text-teal-dark">{score >= 80 ? 'Cyber Guardian!' : 'Terus berlatih!'}</h3>
                <p className="mt-3 text-sm text-teal-dark/60">Kamu menjawab {correctAnswers} dari {quizQuestions.length} pertanyaan dengan benar.</p>
                <div className="mx-auto my-6 grid h-28 w-28 place-items-center rounded-full border-[7px] border-teal bg-teal-mist">
                  <span className="font-display text-4xl text-teal-dark">{score}</span>
                </div>
                <p className="mx-auto max-w-md text-xs leading-5 text-teal-dark/55">Skor dan penyelesaianmu disimpan ke papan peringkat NEXORA. Kunjungi kembali zona ini kapan saja untuk meningkatkan pengetahuanmu.</p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Button variant="secondary" data-remote-cancel="true" onClick={() => { setQuestionIndex(0); setSelectedAnswer(null); setCorrectAnswers(0); setFinished(false); }}><RotateCcw size={16} /> Ulangi kuis</Button>
                  <Button
                    className="flex-1"
                    size="lg"
                    data-remote-ok="true"
                    disabled={submitting || (!completed && !atLocation)}
                    onClick={() => completed && !atLocation ? onClose() : complete(score)}
                  >
                    {submitting
                      ? 'Menyimpan hasil…'
                      : completed && !atLocation
                        ? 'Tutup ulasan'
                        : completed
                          ? 'Simpan hasil ulasan'
                          : !atLocation
                            ? 'Kembali ke Zona Siber untuk klaim'
                            : `Klaim ${mission.reward_xp} XP`}{' '}
                    <Award size={18} />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-teal/10 pt-4 font-mono text-[9px] uppercase tracking-wider text-teal-dark/35">
          <BookOpen size={12} /> Sistem Belajar NEXORA · Progres tersimpan lokal
        </div>
      </div>
    </Modal>
  );
}

export { quizQuestions, ipoLessons };