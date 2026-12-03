import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Compass, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { Badge, Button, Modal } from './ui';
import { RegionContent } from '../game/regions';

export function RegionDiscoveryModal({
  open,
  region,
  playerId,
  onClose,
}: {
  open: boolean;
  region: RegionContent;
  playerId: string;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [completed, setCompleted] = useState(false);
  const storageKey = `nexora_region_${playerId}_${region.id}`;

  useEffect(() => {
    if (!open) return;
    setSelected(null);
    try {
      setCompleted(localStorage.getItem(storageKey) === 'selesai');
    } catch {
      setCompleted(false);
    }
  }, [open, storageKey]);

  function answer(index: number) {
    if (selected !== null) return;
    setSelected(index);
    if (index === region.quiz.answer) {
      setCompleted(true);
      try {
        localStorage.setItem(storageKey, 'selesai');
      } catch {
        // Pembelajaran tetap dapat dibaca jika penyimpanan peramban dibatasi.
      }
    }
  }

  const correct = selected === region.quiz.answer;

  return (
    <Modal open={open} onClose={onClose} title={region.name} maxWidth="max-w-2xl">
      <div className="p-6 sm:p-7">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Badge><Compass size={12} /> Penjelajahan lokasi</Badge>
          {completed && <Badge className="bg-green-100 text-green-700"><CheckCircle2 size={12} /> Wawasan ditemukan</Badge>}
        </div>

        <p className="font-mono text-[9px] uppercase tracking-[.2em] text-teal">{region.tagline}</p>
        <h3 className="font-display mt-2 text-3xl text-teal-dark">{region.lessonTitle}</h3>
        <p className="mt-3 text-sm leading-6 text-teal-dark/60">{region.description}</p>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {region.facts.map((fact, index) => (
            <div key={fact.title} className="rounded-2xl border border-teal/10 bg-[#F7FAFA] p-4">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-teal-mist font-display text-lg text-teal">{index + 1}</span>
              <h4 className="font-display mt-3 text-xl text-teal-dark">{fact.title}</h4>
              <p className="mt-1 text-xs leading-5 text-teal-dark/55">{fact.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-[1.5rem] bg-teal-dark p-5 text-white">
          <div className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[.2em] text-lime">
            <Sparkles size={13} /> Tantangan {region.discoveryName}
          </div>
          <h4 className="mt-3 text-base font-bold leading-6">{region.quiz.question}</h4>
          <div className="mt-4 grid gap-2">
            {region.quiz.options.map((option, index) => {
              const reveal = selected !== null;
              const isCorrect = index === region.quiz.answer;
              const isSelected = selected === index;
              return (
                <button
                  key={option}
                  onClick={() => answer(index)}
                  disabled={reveal}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left text-xs transition ${
                    reveal && isCorrect
                      ? 'border-lime bg-lime text-teal-dark'
                      : reveal && isSelected
                        ? 'border-red-300 bg-red-400/20 text-red-100'
                        : 'border-white/15 bg-white/5 hover:border-lime/60 hover:bg-white/10'
                  }`}
                >
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[10px]">
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span className="flex-1">{option}</span>
                  {reveal && isCorrect && <CheckCircle2 size={17} />}
                  {reveal && isSelected && !isCorrect && <XCircle size={17} />}
                </button>
              );
            })}
          </div>

          {selected !== null && (
            <div className={`mt-4 rounded-xl p-4 text-xs leading-5 ${correct ? 'bg-lime/20 text-lime' : 'bg-white/10 text-white/75'}`}>
              <strong className={correct ? 'text-lime' : 'text-white'}>
                {correct ? 'Jawaban benar! ' : 'Belum tepat. '}
              </strong>
              {region.quiz.explanation}
              {correct && <span className="mt-1 block font-bold">{region.discoveryName} tercatat di jurnal penjelajahanmu.</span>}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          {selected !== null && !correct && (
            <Button variant="secondary" data-remote-cancel="true" onClick={() => setSelected(null)}><RotateCcw size={16} /> Coba lagi</Button>
          )}
          <Button className="flex-1" data-remote-ok="true" onClick={onClose}>
            {completed ? 'Lanjutkan menjelajah' : 'Tutup dan jelajahi'} <BookOpen size={17} />
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export default RegionDiscoveryModal;