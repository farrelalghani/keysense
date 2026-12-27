import React, { useEffect, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { pitchDetector, type MicStatus } from '../audio/pitchDetector';

export const MicStatusPill: React.FC = () => {
  const [status, setStatus] = useState<MicStatus>(pitchDetector.getStatus());

  useEffect(() => {
    return pitchDetector.subscribeStatus(setStatus);
  }, []);

  return (
    <Link
      to="/setup"
      className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
        status.isRunning
          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
          : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:border-sky-500/50 hover:text-white'
      }`}
    >
      {status.isRunning ? (
        <>
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          <Mic className="h-3.5 w-3.5" />
          <span>Mikrofon Aktif</span>
        </>
      ) : (
        <>
          <MicOff className="h-3.5 w-3.5 text-slate-400" />
          <span>Kalibrasi Mikrofon</span>
        </>
      )}
    </Link>
  );
};
