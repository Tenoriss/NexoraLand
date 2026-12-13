import React from 'react';
import { Box, RotateCcw } from 'lucide-react';
import { Button, Panel } from './ui';

export class GameErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error('[NEXORA 3D]', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="grid h-full w-full place-items-center bg-[#B9DDE2] p-6">
        <Panel className="max-w-md p-8 text-center">
          <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-teal-mist text-teal"><Box size={30} /></span>
          <h2 className="font-display mt-5 text-3xl text-teal-dark">Tampilan 3D tidak dapat dimulai</h2>
          <p className="mt-3 text-sm leading-6 text-teal-dark/60">
            Perambanmu mungkin menonaktifkan WebGL atau konteks grafis tidak tersedia. Aktifkan akselerasi perangkat keras, tutup tab 3D lain, atau coba peramban Chrome/Edge versi terbaru.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Button variant="secondary" onClick={() => window.history.back()}>Kembali ke peta</Button>
            <Button onClick={() => window.location.reload()}><RotateCcw size={16} /> Coba lagi</Button>
          </div>
        </Panel>
      </div>
    );
  }
}
