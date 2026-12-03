import { useEffect, useMemo, useState } from 'react';
import { Backpack, Compass, Cpu, CupSoda, Gem, Apple, Check, PackageOpen, Sparkles, X, type LucideIcon } from 'lucide-react';
import { api, InventoryItem, Player } from '../lib/api';
import { Badge, Button, EmptyState, Modal } from './ui';
import { useToast } from './ui';

const iconMap: Record<string, LucideIcon> = {
  backpack: Backpack,
  compass: Compass,
  'cup-soda': CupSoda,
  apple: Apple,
  gem: Gem,
  cpu: Cpu,
};

const categories = ['All', 'Gear', 'Consumables', 'Relics'] as const;
const categoryLabels: Record<(typeof categories)[number], string> = {
  All: 'Semua',
  Gear: 'Peralatan',
  Consumables: 'Konsumsi',
  Relics: 'Relik',
};

export function InventoryModal({
  open,
  playerId,
  onClose,
  onPlayerUpdate,
}: {
  open: boolean;
  playerId: string;
  onClose: () => void;
  onPlayerUpdate: (player: Player) => void;
}) {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [category, setCategory] = useState<(typeof categories)[number]>('All');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const { notify } = useToast();

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    api
      .getInventory(playerId)
      .then(({ items: loaded }) => {
        setItems(loaded);
        setSelectedId((current) => current ?? loaded[0]?.id ?? null);
      })
      .catch((error) => notify(error.message, 'error'))
      .finally(() => setLoading(false));
  }, [open, playerId]);

  const filtered = useMemo(
    () => items.filter((item) => category === 'All' || item.category === category),
    [items, category],
  );
  const selected = items.find((item) => item.id === selectedId) || filtered[0] || null;
  const SelectedIcon = selected ? iconMap[selected.icon] || PackageOpen : PackageOpen;

  async function toggleEquip() {
    if (!selected) return;
    setWorking(true);
    try {
      await api.equipItem(playerId, selected.id, !selected.is_equipped);
      setItems((current) => current.map((item) => item.id === selected.id ? { ...item, is_equipped: !selected.is_equipped } : item));
      notify(`${selected.item_name} ${selected.is_equipped ? 'disimpan di ransel' : 'dipakai'}.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Barang tidak dapat diperbarui.', 'error');
    } finally {
      setWorking(false);
    }
  }

  async function useItem() {
    if (!selected) return;
    setWorking(true);
    try {
      const { player } = await api.useItem(playerId, selected.id);
      onPlayerUpdate(player);
      setItems((current) => current
        .map((item) => item.id === selected.id ? { ...item, quantity: item.quantity - 1 } : item)
        .filter((item) => item.quantity > 0));
      notify(`Kamu menggunakan ${selected.item_name} dan mendapat ${selected.effect_value} XP.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Barang tidak dapat digunakan.', 'error');
    } finally {
      setWorking(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Ransel Penjelajah" maxWidth="max-w-4xl">
      <div className="grid min-h-[520px] md:grid-cols-[1fr_290px]">
        <div className="p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {categories.map((item) => (
                <button key={item} onClick={() => setCategory(item)} className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition ${category === item ? 'bg-teal text-white' : 'bg-teal-mist/60 text-teal hover:bg-teal-mist'}`}>
                  {categoryLabels[item]}
                </button>
              ))}
            </div>
            <Badge>{items.reduce((sum, item) => sum + item.quantity, 0)} barang</Badge>
          </div>

          {loading ? (
            <div className="grid min-h-[330px] place-items-center"><div className="h-10 w-10 animate-spin rounded-full border-4 border-teal/15 border-t-teal" /></div>
          ) : filtered.length === 0 ? (
            <EmptyState title="Tidak ada barang di kategori ini" description="Jelajahi pulau dan selesaikan misi untuk menemukan lebih banyak barang." />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {filtered.map((item) => {
                const Icon = iconMap[item.icon] || PackageOpen;
                const active = selected?.id === item.id;
                return (
                  <button key={item.id} onClick={() => setSelectedId(item.id)} className={`relative rounded-[1.35rem] border-2 p-4 text-left transition hover:-translate-y-0.5 ${active ? 'border-teal bg-teal-mist shadow-sm' : 'border-teal/10 bg-[#FAFBFB] hover:border-teal/35'}`}>
                    {item.is_equipped && <span className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-full bg-teal text-white"><Check size={13} /></span>}
                    <span className={`grid h-12 w-12 place-items-center rounded-2xl ${active ? 'bg-white text-teal' : 'bg-teal-mist text-teal'}`}><Icon size={24} /></span>
                    <p className="mt-4 text-sm font-bold leading-tight text-teal-dark">{item.item_name}</p>
                    <p className="mt-1 font-mono text-[8px] uppercase tracking-wider text-teal-dark/40">{categoryLabels[item.category as keyof typeof categoryLabels] || item.category}</p>
                    <span className="absolute bottom-3 right-3 rounded-full bg-white px-2 py-1 font-mono text-[9px] text-teal shadow-sm">×{item.quantity}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="border-t border-teal/10 bg-[#F4F8F7] p-6 md:border-l md:border-t-0">
          {selected ? (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between">
                <span className="grid h-20 w-20 place-items-center rounded-[1.5rem] bg-teal text-lime shadow-button"><SelectedIcon size={37} /></span>
                <button onClick={onClose} className="rounded-full p-2 text-teal-dark/40 hover:bg-white md:hidden" aria-label="Tutup inventaris"><X size={18} /></button>
              </div>
              <p className="mt-5 font-mono text-[9px] uppercase tracking-[.22em] text-teal">{categoryLabels[selected.category as keyof typeof categoryLabels] || selected.category}</p>
              <h3 className="font-display mt-1 text-3xl leading-none text-teal-dark">{selected.item_name}</h3>
              <p className="mt-4 text-sm leading-6 text-teal-dark/60">{selected.description}</p>
              {selected.is_equipped && <Badge className="mt-4 self-start bg-green-100 text-green-700"><Check size={11} /> Sedang dipakai</Badge>}
              {selected.category === 'Consumables' && (
                <div className="mt-4 flex items-center gap-2 rounded-xl bg-lime/40 p-3 text-xs text-teal-dark"><Sparkles size={15} /> Memberi {selected.effect_value} XP saat digunakan</div>
              )}
              <div className="mt-auto pt-7">
                {selected.category === 'Consumables' ? (
                  <Button className="w-full" onClick={useItem} disabled={working}>{working ? 'Menggunakan…' : 'Gunakan barang'}</Button>
                ) : (
                  <Button className="w-full" variant={selected.is_equipped ? 'secondary' : 'primary'} onClick={toggleEquip} disabled={working}>
                    {working ? 'Memperbarui…' : selected.is_equipped ? 'Simpan di ransel' : 'Pakai barang'}
                  </Button>
                )}
                <p className="mt-3 text-center font-mono text-[8px] uppercase tracking-widest text-teal-dark/35">Tersimpan di basis data lokal NEXORA</p>
              </div>
            </div>
          ) : (
            <EmptyState title="Pilih barang" description="Pilih barang untuk melihat detailnya." />
          )}
        </aside>
      </div>
    </Modal>
  );
}

export default InventoryModal;