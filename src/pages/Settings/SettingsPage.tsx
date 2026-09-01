import React, { useState, useEffect } from 'react';
import dbService from '../../services/db';
import { isFirebaseConfigured } from '../../firebase/config';
import type { Settings } from '../../types';
import { Settings as SettingsIcon, Save, Database, HelpCircle, AlertCircle, RefreshCw } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<Settings>({
    plantName: 'Krishna Water Supply',
    defaultBottleRate: 30,
  });
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      try {
        const data = await dbService.getSettings();
        setSettings(data);
      } catch (err) {
        console.error('Failed to load settings:', err);
        setErrorMsg('Could not fetch settings. Please check your setup.');
      } finally {
        setIsLoading(false);
      }
    }
    loadSettings();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      await dbService.updateSettings(settings);
      setSuccessMsg('Settings saved successfully!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err) {
      console.error(err);
      setErrorMsg('Failed to save settings. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleReload = () => {
    window.location.reload();
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-2 text-sm text-muted-foreground">Loading configurations...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Title block */}
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
          <SettingsIcon className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-foreground">System Configurations</h2>
          <p className="text-sm text-muted-foreground">Manage your plant settings and check database integration</p>
        </div>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-sm font-medium animate-fadeIn">
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm font-medium animate-fadeIn">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Plant General Settings Form */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-card border border-border/80 shadow-sm">
          <h3 className="text-lg font-bold text-foreground mb-4">Plant Profile</h3>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="plantName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Water Plant Name
              </label>
              <input
                type="text"
                id="plantName"
                required
                value={settings.plantName}
                onChange={(e) => setSettings({ ...settings, plantName: e.target.value })}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                placeholder="e.g. Ganga Water Supplier"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="defaultBottleRate" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Default Bottle Rate (₹)
              </label>
              <input
                type="number"
                id="defaultBottleRate"
                required
                min="0"
                step="any"
                value={settings.defaultBottleRate}
                onChange={(e) => setSettings({ ...settings, defaultBottleRate: e.target.value === '' ? 0 : Number(e.target.value) })}
                className="w-full px-4 py-2.5 rounded-xl border border-border bg-input text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary transition-all"
                placeholder="e.g. 5.5 or 30"
              />
              <p className="text-[11px] text-muted-foreground">Used as standard billing rate when adding new customers.</p>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground font-semibold shadow-md shadow-primary/10 hover:shadow-primary/20 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 transition-all text-sm mt-6"
            >
              {isSaving ? (
                <span className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin"></span>
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Save Configurations</span>
            </button>
          </form>
        </div>

        {/* Database Diagnostics Box */}
        <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold text-foreground mb-4">Database System</h3>
            
            {isFirebaseConfigured ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400">
                  <Database className="w-5 h-5 mt-0.5 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold">Cloud Firestore Live</h4>
                    <p className="text-[11px] mt-0.5 text-emerald-600/80 dark:text-emerald-400/80">
                      All records are synchronized directly with your remote Google Firebase database in real-time.
                    </p>
                  </div>
                </div>

                <div className="text-xs space-y-1.5 text-muted-foreground bg-secondary/50 p-3 rounded-xl">
                  <div><span className="font-bold">Project ID:</span> {import.meta.env.VITE_FIREBASE_PROJECT_ID}</div>
                  <div><span className="font-bold">Mode:</span> Remote Production</div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400">
                  <HelpCircle className="w-5 h-5 mt-0.5 shrink-0" />
                  <div>
                    <h4 className="text-sm font-bold">Running Demo Mode</h4>
                    <p className="text-[11px] mt-0.5 text-amber-600/80 dark:text-amber-400/80">
                      Storing data locally in your browser's LocalStorage. Data is persisted between page reloads, but is limited to this device.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2 p-3 rounded-xl bg-blue-500/5 border border-blue-500/10 text-blue-600 dark:text-blue-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <p className="leading-normal">
                    To connect to Firestore, create a <code className="bg-secondary text-foreground px-1 py-0.5 rounded font-mono">.env</code> file in your root folder and set the Firebase credentials.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-border/80">
            <button
              onClick={handleReload}
              className="flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl border border-border text-muted-foreground hover:bg-secondary hover:text-foreground transition-all text-xs font-semibold"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Test & Reload Connection</span>
            </button>
          </div>
        </div>
      </div>
      
      {/* Configuration Env Template Card */}
      {!isFirebaseConfigured && (
        <div className="p-6 rounded-2xl bg-card border border-border/80 shadow-sm">
          <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
            <span>Setup Google Firestore integration</span>
          </h3>
          <p className="text-xs text-muted-foreground mb-4">
            Copy the following variables and place them in a <code className="bg-secondary px-1.5 py-0.5 rounded text-foreground font-mono">.env</code> file inside the root folder of this project:
          </p>
          <pre className="p-4 rounded-xl bg-secondary font-mono text-xs overflow-x-auto text-foreground border border-border/80 select-all">
{`VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain_here
VITE_FIREBASE_PROJECT_ID=your_project_id_here
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket_here
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id_here
VITE_FIREBASE_APP_ID=your_app_id_here`}
          </pre>
        </div>
      )}
    </div>
  );
};
export default SettingsPage;
