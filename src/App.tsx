import React, { useState, useEffect } from 'react';
import { Upload, Languages, Settings, Download, Search, CheckCircle2, AlertCircle, RefreshCw } from 'lucide-react';
import { flattenJSON, unflattenJSON } from './utils/jsonUtils';
import { processTranslationWithBatches, TranslationProvider } from './services/translation';

type FlatRecord = Record<string, string>;

function App() {
  const [provider, setProvider] = useState<TranslationProvider>(
    () => (localStorage.getItem('translation_provider') as TranslationProvider) || 'openai'
  );
  const [openaiKey, setOpenaiKey] = useState(() => localStorage.getItem('openai_key') || '');
  const [deeplKey, setDeeplKey] = useState(() => localStorage.getItem('deepl_key') || '');
  const [myMemoryEmail, setMyMemoryEmail] = useState(() => localStorage.getItem('mymemory_email') || '');
  const [showSettings, setShowSettings] = useState(false);

  const [masterLang, setMasterLang] = useState('English');
  const [targetLang, setTargetLang] = useState('Croatian');

  const [masterFile, setMasterFile] = useState<File | null>(null);
  const [translatedFile, setTranslatedFile] = useState<File | null>(null);

  const [flatMaster, setFlatMaster] = useState<FlatRecord>({});
  const [flatTranslation, setFlatTranslation] = useState<FlatRecord>({});

  const [isTranslating, setIsTranslating] = useState(false);
  const [translationProgress, setTranslationProgress] = useState(0);
  const [totalToTranslate, setTotalToTranslate] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => { localStorage.setItem('translation_provider', provider); }, [provider]);
  useEffect(() => { localStorage.setItem('openai_key', openaiKey); }, [openaiKey]);
  useEffect(() => { localStorage.setItem('deepl_key', deeplKey); }, [deeplKey]);
  useEffect(() => { localStorage.setItem('mymemory_email', myMemoryEmail); }, [myMemoryEmail]);

  const handleMasterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setMasterFile(file);
      const text = await file.text();
      try {
        const json = JSON.parse(text);
        const flat = flattenJSON(json);
        setFlatMaster(flat);

        // initialize flat translation with empty strings if it doesn't have the keys
        setFlatTranslation(prev => {
          const next = { ...prev };
          Object.keys(flat).forEach(k => {
            if (next[k] === undefined) next[k] = '';
          });
          return next;
        });
      } catch (err) {
        alert("Failed to parse Master JSON");
      }
    }
  };

  const handleTranslationUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setTranslatedFile(file);
      const text = await file.text();
      try {
        const json = JSON.parse(text);
        const flat = flattenJSON(json);
        setFlatTranslation(flat);
      } catch (err) {
        alert("Failed to parse Translation JSON");
      }
    }
  };

  const handleTranslationChange = (key: string, val: string) => {
    setFlatTranslation(prev => ({ ...prev, [key]: val }));
  };

  const translateMissing = async () => {
    const needsKey = (provider === 'openai' && !openaiKey) || (provider === 'deepl' && !deeplKey);
    if (needsKey) {
      alert(`Please enter a ${provider === 'openai' ? 'OpenAI' : 'DeepL'} API key in Settings first.`);
      setShowSettings(true);
      return;
    }
    const missing: Record<string, string> = {};
    Object.keys(flatMaster).forEach(k => {
      if (!flatTranslation[k] || flatTranslation[k].trim() === '') {
        missing[k] = flatMaster[k];
      }
    });

    const entriesCount = Object.keys(missing).length;
    if (entriesCount === 0) {
      alert("No missing translations found!");
      return;
    }

    setIsTranslating(true);
    setTranslationProgress(0);
    setTotalToTranslate(entriesCount);

    try {
      const results = await processTranslationWithBatches(
        { provider, openaiKey, deeplKey, myMemoryEmail },
        missing,
        masterLang,
        targetLang,
        (done) => setTranslationProgress(done)
      );

      setFlatTranslation(prev => ({ ...prev, ...results }));
    } catch (err) {
      console.error(err);
      alert("Translation process encountered an error.");
    } finally {
      setIsTranslating(false);
      setTranslationProgress(0);
    }
  };

  const handleDownload = () => {
    const unflat = unflattenJSON(flatTranslation);
    const blob = new Blob([JSON.stringify(unflat, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `translation_${targetLang.toUpperCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredKeys = Object.keys(flatMaster).filter(k =>
    k.toLowerCase().includes(searchQuery.toLowerCase()) ||
    flatMaster[k].toLowerCase().includes(searchQuery.toLowerCase()) ||
    (flatTranslation[k] || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const missingCount = Object.keys(flatMaster).filter(k => !flatTranslation[k]).length;
  const totalCount = Object.keys(flatMaster).length;
  const completedCount = totalCount - missingCount;
  const progressPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900 text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-slate-900/60 border-b border-indigo-500/20 px-6 py-4 flex items-center justify-between shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-500/20 p-2 rounded-xl backdrop-blur-md border border-indigo-400/30">
            <Languages className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-300 to-purple-300 bg-clip-text text-transparent">JSON L10N Studio</h1>
            <p className="text-xs text-indigo-300/70 font-medium tracking-wide">Professional Translation Tool</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative group">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 group-focus-within:text-indigo-400 transition-colors" />
            <input
              type="text"
              placeholder="Search keys or values..."
              className="bg-slate-800/50 border border-slate-700/50 rounded-full pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-400/50 transition-all w-64 placeholder:text-slate-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="p-2.5 rounded-full hover:bg-slate-800/80 border border-transparent hover:border-slate-700 transition-all text-slate-400 hover:text-white"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Settings Modal (Overlay) */}
      {showSettings && (
        <div className="absolute top-20 right-6 z-50 w-80 bg-slate-800/90 backdrop-blur-xl border border-slate-700/60 p-5 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.5)]">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-semibold text-lg flex items-center gap-2">
              <Settings className="w-4 h-4 text-indigo-400" />
              Settings
            </h3>
            <button onClick={() => setShowSettings(false)} className="text-slate-400 hover:text-white transition-colors">
              <CheckCircle2 className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-2">Translation Provider</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['openai', 'deepl', 'mymemory'] as TranslationProvider[]).map(p => (
                  <button
                    key={p}
                    onClick={() => setProvider(p)}
                    className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-all border ${
                      provider === p
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-900/50 border-slate-700 text-slate-400 hover:text-white hover:border-slate-600'
                    }`}
                  >
                    {p === 'openai' ? 'OpenAI' : p === 'deepl' ? 'DeepL' : 'MyMemory'}
                  </button>
                ))}
              </div>
            </div>

            {provider === 'openai' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">OpenAI API Key</label>
                <input
                  type="password"
                  value={openaiKey}
                  onChange={e => setOpenaiKey(e.target.value)}
                  placeholder="sk-..."
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <p className="text-[10px] text-slate-500 mt-1">Uses gpt-4o-mini. Paid, but handles any language and preserves placeholders well.</p>
              </div>
            )}

            {provider === 'deepl' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">DeepL API Key <span className="text-emerald-400">(Free tier: 500k chars/mo)</span></label>
                <input
                  type="password"
                  value={deeplKey}
                  onChange={e => setDeeplKey(e.target.value)}
                  placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx:fx"
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <p className="text-[10px] text-slate-500 mt-1">Free key at deepl.com/pro#developer — append <code className="text-slate-400">:fx</code> to the key for the free API endpoint.</p>
              </div>
            )}

            {provider === 'mymemory' && (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Email <span className="text-emerald-400">(optional, for higher limits)</span></label>
                <input
                  type="email"
                  value={myMemoryEmail}
                  onChange={e => setMyMemoryEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full bg-slate-900/50 border border-slate-700 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                />
                <p className="text-[10px] text-slate-500 mt-1">No key needed. 1,000 words/day free; adding your email raises it to 10,000. Translates one key at a time — may be slow for large files.</p>
              </div>
            )}

            <p className="text-[10px] text-slate-600">All credentials are stored only in your browser's local storage.</p>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col gap-6">

        {/* Upload & Dashboard Section */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Master Section */}
          <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-6 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent pointer-events-none" />
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-widest mb-4 flex justify-between items-center">
              Master File
              <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full capitalize">{masterLang}</span>
            </h2>
            <div className="mb-4">
              <input
                type="text"
                value={masterLang}
                onChange={e => setMasterLang(e.target.value)}
                placeholder="Master Language (e.g. English)"
                className="w-full bg-transparent border-b border-slate-700 px-1 py-1 text-lg font-medium focus:outline-none focus:border-indigo-400 transition-colors mb-2"
              />
            </div>

            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-600/50 hover:border-indigo-500/50 hover:bg-indigo-500/5 rounded-2xl cursor-pointer transition-all">
              <div className="flex flex-col items-center justify-center pt-5 pb-6 text-slate-400 group-hover:text-indigo-300">
                <Upload className="w-8 h-8 mb-3" />
                <p className="text-sm font-medium">{masterFile ? masterFile.name : "Upload Master JSON"}</p>
              </div>
              <input type="file" className="hidden" accept=".json" onChange={handleMasterUpload} />
            </label>
          </div>

          {/* Target Section */}
          <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-6 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent pointer-events-none" />
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-widest mb-4 flex justify-between items-center">
              Translation File
              <span className="text-xs bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full capitalize">{targetLang}</span>
            </h2>
            <div className="mb-4">
              <input
                type="text"
                value={targetLang}
                onChange={e => setTargetLang(e.target.value)}
                placeholder="Target Language (e.g. Croatian)"
                className="w-full bg-transparent border-b border-slate-700 px-1 py-1 text-lg font-medium focus:outline-none focus:border-purple-400 transition-colors mb-2"
              />
            </div>

            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-600/50 hover:border-purple-500/50 hover:bg-purple-500/5 rounded-2xl cursor-pointer transition-all">
              <div className="flex flex-col items-center justify-center pt-5 pb-6 text-slate-400 group-hover:text-purple-300">
                <Upload className="w-8 h-8 mb-3" />
                <p className="text-sm font-medium">{translatedFile ? translatedFile.name : "Upload Translation JSON"}</p>
                <p className="text-[10px] opacity-60 mt-1">(Or leave empty to create new)</p>
              </div>
              <input type="file" className="hidden" accept=".json" onChange={handleTranslationUpload} />
            </label>
          </div>

          {/* Stats & Actions Section */}
          <div className="bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-3xl p-6 flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-widest mb-4">Progress</h2>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-slate-400">Translated Keys</span>
                <span className="font-semibold">{completedCount} / {totalCount}</span>
              </div>
              <div className="w-full bg-slate-900/50 h-3 rounded-full overflow-hidden border border-slate-700/50">
                <div
                  className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-500 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              {isTranslating && (
                <p className="text-xs text-indigo-400 mt-3 animate-pulse flex items-center gap-2">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Translating: {translationProgress} / {totalToTranslate}
                </p>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={translateMissing}
                disabled={isTranslating || missingCount === 0}
                className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 px-4 rounded-xl transition-all shadow-lg hover:shadow-indigo-500/25 flex items-center justify-center gap-2"
              >
                {isTranslating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                Translate Missing
              </button>
              <button
                onClick={handleDownload}
                disabled={totalCount === 0}
                className="flex-1 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 px-4 rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 border border-slate-600 hover:border-slate-500"
              >
                <Download className="w-4 h-4" />
                Download JSON
              </button>
            </div>
          </div>
        </div>

        {/* Translation Table */}
        <div className="flex-1 bg-slate-800/40 backdrop-blur-xl border border-slate-700/50 rounded-3xl overflow-hidden flex flex-col shadow-2xl">
          <div className="grid grid-cols-12 gap-4 p-4 border-b border-slate-700/50 bg-slate-900/50 text-xs font-bold text-slate-400 uppercase tracking-widest sticky top-0 z-10">
            <div className="col-span-3 pl-2">JSON Key</div>
            <div className="col-span-4 border-l border-slate-700/50 pl-4">{masterLang} (Master)</div>
            <div className="col-span-5 border-l border-slate-700/50 pl-4">{targetLang} (Translation)</div>
          </div>

          <div className="flex-1 overflow-y-auto w-full">
            {totalCount === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-500">
                <AlertCircle className="w-10 h-10 mb-3 opacity-50" />
                <p>Upload a Master JSON file to start translating.</p>
              </div>
            ) : filteredKeys.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-500">
                <Search className="w-10 h-10 mb-3 opacity-50" />
                <p>No keys match your search.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-700/30">
                {filteredKeys.map(k => {
                  const mVal = flatMaster[k];
                  const tVal = flatTranslation[k] || '';
                  const isEmpty = tVal.trim() === '';
                  return (
                    <div key={k} className="grid grid-cols-12 gap-4 p-4 min-h-[4rem] hover:bg-slate-800/50 transition-colors group">
                      <div className="col-span-3 flex items-start">
                        <div className="bg-slate-900/60 border border-slate-700/50 px-2 py-1 rounded select-all font-mono text-[11px] text-indigo-300 break-all w-full leading-relaxed">
                          {k}
                        </div>
                      </div>
                      <div className="col-span-4 border-l border-slate-700/50 pl-4 flex items-start text-sm text-slate-300 leading-relaxed font-medium">
                        {mVal}
                      </div>
                      <div className="col-span-5 border-l border-slate-700/50 pl-4 flex items-start relative">
                        <textarea
                          className={`w-full bg-slate-900/50 border ${isEmpty ? 'border-amber-500/50' : 'border-emerald-500/30'} rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 min-h-[2.5rem] resize-y transition-all`}
                          value={tVal}
                          onChange={(e) => handleTranslationChange(k, e.target.value)}
                          placeholder="Needs translation..."
                          rows={2}
                        />
                        {isEmpty && (
                          <div className="absolute right-6 flex items-center justify-center h-full inset-y-0 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                            <AlertCircle className="w-4 h-4 text-amber-500/70" />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

      </main>
    </div>
  );
}

export default App;
