import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Download,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { decodeSaveBackupCode, encodeSaveBackupCode } from '../game/storage';
import { SaveData } from '../game/types';

export type CloudSyncStatus = 'signed-out' | 'syncing' | 'synced' | 'error';

interface CloudSavePanelProps {
  saveSnapshot: SaveData;
  userEmail: string | null;
  userDisplayName: string | null;
  authReady: boolean;
  cloudStatus: CloudSyncStatus;
  lastSyncedAt: number | null;
  cloudError: string | null;
  pendingConflict: { cloudSave: SaveData } | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onResolveConflict: (choice: 'merge' | 'cloud' | 'local') => void;
  onImportSave: (save: SaveData, mode: 'merge' | 'replace') => void;
}

function summarizeSave(s: SaveData): string {
  return `Lv.${s.level} · ${s.unlockedCarIds.length} Cars · ${s.coins.toLocaleString()} Coins`;
}

export const CloudSavePanel: React.FC<CloudSavePanelProps> = ({
  saveSnapshot,
  userEmail,
  userDisplayName,
  authReady,
  cloudStatus,
  lastSyncedAt,
  cloudError,
  pendingConflict,
  onSignIn,
  onSignOut,
  onSyncNow,
  onResolveConflict,
  onImportSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importText, setImportText] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleCopyBackupCode = async () => {
    try {
      const code = encodeSaveBackupCode(saveSnapshot);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
        setCopiedCode(true);
        setFeedback({ ok: true, text: 'Backup code copied! Paste it into Notes or another device to restore anytime.' });
        window.setTimeout(() => setCopiedCode(false), 2400);
      } else {
        setImportText(code);
        setFeedback({ ok: true, text: 'Backup code generated below — select and copy it.' });
      }
    } catch {
      const code = encodeSaveBackupCode(saveSnapshot);
      setImportText(code);
      setFeedback({ ok: true, text: 'Backup code generated below — select and copy it.' });
    }
  };

  const handleDownloadJson = () => {
    try {
      const blob = new Blob([JSON.stringify(saveSnapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `apex-drift-save-lv${saveSnapshot.level}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ ok: true, text: 'Downloaded .json save file to your device.' });
    } catch {
      setFeedback({ ok: false, text: 'Could not download file on this browser.' });
    }
  };

  const handleApplyImport = (mode: 'merge' | 'replace') => {
    const decoded = decodeSaveBackupCode(importText);
    if (!decoded) {
      setFeedback({ ok: false, text: 'Invalid backup code or JSON. Paste a full APEX1:... code or save JSON.' });
      return;
    }
    onImportSave(decoded, mode);
    setImportText('');
    setFeedback({
      ok: true,
      text:
        mode === 'merge'
          ? 'Merged backup progress! Kept your highest cars, levels, coins & items.'
          : 'Loaded backup save onto this device.',
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
        setFeedback({ ok: true, text: `Loaded "${file.name}". Tap Merge or Replace below.` });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const lastSyncLabel = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Not yet';

  return (
    <div className="flex flex-col gap-3.5">
      {/* Cloud Conflict Resolution Banner */}
      {pendingConflict && (
        <div className="rounded-2xl bg-amber-500/15 p-4 ring-1 ring-amber-400/45">
          <div className="flex items-center gap-2 text-amber-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="font-display text-xs font-extrabold uppercase tracking-wider">
              Cloud &amp; Device Progress Differ
            </span>
          </div>
          <p className="mt-1.5 text-xs font-medium text-slate-200">
            Choose how to combine your saved garage without losing cars or coins:
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl bg-slate-950/75 p-2.5 ring-1 ring-white/10">
              <div className="font-bold text-slate-400">This Device</div>
              <div className="mt-0.5 font-display font-extrabold text-white">
                {summarizeSave(saveSnapshot)}
              </div>
            </div>
            <div className="rounded-xl bg-slate-950/75 p-2.5 ring-1 ring-sky-400/30">
              <div className="font-bold text-sky-300">Cloud Account</div>
              <div className="mt-0.5 font-display font-extrabold text-white">
                {summarizeSave(pendingConflict.cloudSave)}
              </div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onResolveConflict('merge')}
              className="flex min-h-[40px] flex-1 items-center justify-center rounded-xl bg-emerald-400 px-3 font-display text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300 active:scale-95"
            >
              Merge Both (Keep Best)
            </button>
            <button
              type="button"
              onClick={() => onResolveConflict('cloud')}
              className="flex min-h-[40px] items-center justify-center rounded-xl bg-sky-400/20 px-3 font-display text-xs font-extrabold text-sky-200 ring-1 ring-sky-400/40 transition hover:bg-sky-400/30 active:scale-95"
            >
              Load Cloud
            </button>
            <button
              type="button"
              onClick={() => onResolveConflict('local')}
              className="flex min-h-[40px] items-center justify-center rounded-xl bg-white/10 px-3 font-display text-xs font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/15 active:scale-95"
            >
              Keep Device
            </button>
          </div>
        </div>
      )}

      {/* Google Cloud Sync Card */}
      <div className="rounded-2xl bg-sky-500/12 p-4 ring-1 ring-sky-400/35">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sky-300">
            {userEmail ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4 text-slate-400" />}
            <span className="font-display text-xs font-extrabold uppercase tracking-wider">
              Cross-Device Cloud Sync
            </span>
          </div>
          <span
            className={`rounded-lg px-2 py-0.5 font-display text-[10px] font-extrabold uppercase ${
              cloudStatus === 'synced'
                ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-400/40'
                : cloudStatus === 'syncing'
                  ? 'bg-sky-400/20 text-sky-200 ring-1 ring-sky-400/40'
                  : cloudStatus === 'error'
                    ? 'bg-rose-400/20 text-rose-300 ring-1 ring-rose-400/40'
                    : 'bg-white/10 text-slate-300'
            }`}
          >
            {cloudStatus === 'synced'
              ? 'Synced'
              : cloudStatus === 'syncing'
                ? 'Syncing...'
                : cloudStatus === 'error'
                  ? 'Error'
                  : 'Local Only'}
          </span>
        </div>

        {!authReady ? (
          <p className="mt-2 text-xs font-medium text-slate-300">Checking cloud session...</p>
        ) : userEmail ? (
          <div className="mt-2.5 flex flex-col gap-2.5">
            <div className="rounded-xl bg-slate-950/75 px-3 py-2.5 ring-1 ring-white/10">
              <div className="truncate text-xs font-extrabold text-white">
                {userDisplayName || 'Apex Driver'}
              </div>
              <div className="truncate text-[11px] font-medium text-slate-400">
                {userEmail} · Last synced {lastSyncLabel}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onSyncNow}
                disabled={cloudStatus === 'syncing'}
                className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-sky-400 font-display text-xs font-extrabold text-slate-950 transition hover:bg-sky-300 active:scale-95 disabled:opacity-55"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${cloudStatus === 'syncing' ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3.5 font-display text-xs font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/15 active:scale-95"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-2 flex flex-col gap-2.5">
            <p className="text-xs font-medium leading-relaxed text-slate-300">
              Sign in with Google to permanently save your cars, coins, levels, upgrades, drivers, and cosmetics across iPad, phone, and desktop.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              disabled={cloudStatus === 'syncing'}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-white font-display text-xs font-extrabold tracking-wide text-slate-950 shadow-lg transition hover:bg-slate-100 active:scale-95 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4 text-sky-600" />
              Sign In With Google To Sync
            </button>
          </div>
        )}

        {cloudError && (
          <p className="mt-2 rounded-xl bg-rose-500/15 px-3 py-2 text-[11px] font-semibold text-rose-200 ring-1 ring-rose-400/30">
            {cloudError}
          </p>
        )}
      </div>

      {/* Portable Save Code & File Backup */}
      <div className="rounded-2xl bg-white/6 p-4 ring-1 ring-white/12">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            <span className="font-display text-xs font-extrabold uppercase tracking-wider">
              Portable Backup Code &amp; File
            </span>
          </div>
          <span className="font-display text-[10px] font-bold text-slate-300">
            {summarizeSave(saveSnapshot)}
          </span>
        </div>

        <p className="mt-1.5 text-[11px] font-medium leading-relaxed text-slate-300">
          Updates on this same link automatically keep your iPad progress. Use a Backup Code or file anytime you move to a new link or device.
        </p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleCopyBackupCode}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-400/20 px-3 font-display text-xs font-extrabold text-emerald-200 ring-1 ring-emerald-400/40 transition hover:bg-emerald-400/30 active:scale-95"
          >
            {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedCode ? 'Copied Code!' : 'Copy Backup Code'}
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3 font-display text-xs font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/15 active:scale-95"
          >
            <Download className="h-3.5 w-3.5" />
            Download .json
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
              Restore / Transfer Save
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-300 hover:text-sky-200"
            >
              <Upload className="h-3 w-3" />
              Upload .json
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          <textarea
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              if (feedback) setFeedback(null);
            }}
            rows={2}
            spellCheck={false}
            placeholder="Paste APEX1:... backup code or JSON save here..."
            className="w-full rounded-xl bg-slate-950/90 px-3 py-2 font-mono text-[11px] text-white placeholder-slate-500 ring-1 ring-white/15 focus:outline-none focus:ring-2 focus:ring-sky-400"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={() => handleApplyImport('merge')}
              className="min-h-[40px] rounded-xl bg-emerald-400 px-3 font-display text-xs font-extrabold text-slate-950 transition hover:bg-emerald-300 active:scale-95 disabled:opacity-40"
            >
              Merge (Keep All)
            </button>
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={() => handleApplyImport('replace')}
              className="min-h-[40px] rounded-xl bg-white/10 px-3 font-display text-xs font-extrabold text-white ring-1 ring-white/15 transition hover:bg-white/15 active:scale-95 disabled:opacity-40"
            >
              Replace Device Save
            </button>
          </div>
        </div>

        {feedback && (
          <p
            className={`mt-2.5 rounded-xl px-3 py-2 text-[11px] font-semibold ${
              feedback.ok
                ? 'bg-emerald-500/15 text-emerald-200 ring-1 ring-emerald-400/30'
                : 'bg-rose-500/15 text-rose-200 ring-1 ring-rose-400/30'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </div>
  );
};
