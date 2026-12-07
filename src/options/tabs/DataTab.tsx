import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  Trash2,
  Lock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  clearAllData,
  exportDataJSON,
  importDataJSON,
} from '../../core/storage';
import { encryptJSON, decryptJSON } from '../../core/crypto';
import { EncryptedPayloadSchema } from '../../core/schema';

interface DataTabProps {
  onReloadAll: () => Promise<void>;
}

export function DataTab({ onReloadAll }: DataTabProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleExport(encrypted = false) {
    setStatus(null);
    try {
      const rawJson = await exportDataJSON();
      let output = rawJson;
      let filename = `autofill-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;

      if (encrypted) {
        if (passphrase.trim().length < 6) {
          setStatus({ ok: false, msg: 'Enter a passphrase of at least 6 characters to encrypt.' });
          return;
        }
        const payload = await encryptJSON(JSON.parse(rawJson), passphrase.trim());
        output = JSON.stringify(payload, null, 2);
        filename = `autofill-ai-backup-encrypted-${new Date().toISOString().slice(0, 10)}.json`;
      }

      const blob = new Blob([output], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
      setStatus({
        ok: true,
        msg: encrypted
          ? 'Encrypted backup exported (API key excluded).'
          : 'Backup exported as JSON (API key excluded).',
      });
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Export failed.',
      });
    }
  }

  async function handleImportFile(file: File) {
    setStatus(null);
    try {
      const text = await file.text();
      let jsonToImport = text;

      const parsedRaw = JSON.parse(text) as unknown;
      const encCheck = EncryptedPayloadSchema.safeParse(parsedRaw);
      if (encCheck.success) {
        if (!passphrase.trim()) {
          setStatus({
            ok: false,
            msg: 'This backup is encrypted. Enter the passphrase above and import again.',
          });
          return;
        }
        const decrypted = await decryptJSON<unknown>(encCheck.data, passphrase.trim());
        jsonToImport = JSON.stringify(decrypted);
      }

      const res = await importDataJSON(jsonToImport);
      await onReloadAll();
      setStatus({
        ok: true,
        msg: `Imported settings and ${res.profilesCount} profile(s) successfully.`,
      });
    } catch (err) {
      setStatus({
        ok: false,
        msg: err instanceof Error ? err.message : 'Import failed. Check file or passphrase.',
      });
    }
  }

  async function handleDeleteAll() {
    await clearAllData();
    setConfirmDelete(false);
    await onReloadAll();
    setStatus({ ok: true, msg: 'All settings, profiles, and API key have been erased.' });
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">Data & Privacy</h2>
        <p className="text-sm text-ink-muted">
          Export or import your profiles and settings. Your API key is never included in exports.
        </p>
      </div>

      {status && (
        <div
          className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm ${
            status.ok
              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {status.ok ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{status.msg}</span>
        </div>
      )}

      {/* Export / Import */}
      <section className="rounded-2xl border border-surface-border bg-surface-card p-5 shadow-sm space-y-4">
        <h3 className="font-medium">Backup & Restore</h3>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => handleExport(false)}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-white transition hover:bg-accent-hover"
          >
            <Download className="h-4 w-4" /> Export JSON
          </button>

          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-2 rounded-xl border border-surface-border bg-surface px-4 py-2.5 text-sm font-medium text-ink transition hover:border-accent"
          >
            <Upload className="h-4 w-4" /> Import JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {/* Optional Web Crypto PBKDF2 + AES-GCM */}
        <div className="rounded-xl border border-surface-border bg-surface p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Lock className="h-4 w-4 text-accent" />
            Optional Encrypted Backup (PBKDF2 + AES-GCM)
          </div>
          <p className="text-xs text-ink-muted">
            Provide a passphrase to export an AES-256-GCM encrypted backup or decrypt one on import.
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Master passphrase (min 6 chars)"
              className="flex-1 rounded-xl border border-surface-border bg-surface-card px-3 py-2 text-sm text-ink outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={() => handleExport(true)}
              className="rounded-xl border border-surface-border bg-surface-card px-4 py-2 text-sm font-medium hover:border-accent"
            >
              Export Encrypted
            </button>
          </div>
        </div>
      </section>

      {/* Danger Zone */}
      <section className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 space-y-3">
        <div className="flex items-center gap-2 font-medium text-rose-600 dark:text-rose-400">
          <Trash2 className="h-4 w-4" />
          <h3>Delete Everything</h3>
        </div>
        <p className="text-xs text-ink-muted">
          Permanently removes all profiles, settings, site/field rules, and your stored API key.
        </p>

        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-500 hover:text-white dark:text-rose-400"
          >
            Delete all data...
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
              Are you sure? This cannot be undone.
            </span>
            <button
              type="button"
              onClick={handleDeleteAll}
              className="rounded-xl bg-rose-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Yes, erase everything
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="rounded-xl border border-surface-border bg-surface-card px-3 py-1.5 text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
