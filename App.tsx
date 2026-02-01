
import React, { useState, useEffect } from 'react';
import { AppStage, MoodBubble, HealingResult } from './types';
import PhysicsWorld from './components/PhysicsWorld';
import { generateHealingContent } from './services/geminiService';

const App: React.FC = () => {
  const [stage, setStage] = useState<AppStage>(AppStage.VENTING);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [bubbles, setBubbles] = useState<MoodBubble[]>([]);
  const [inputText, setInputText] = useState('');
  const [keptBubbles, setKeptBubbles] = useState<MoodBubble[]>([]);
  const [sortingIndex, setSortingIndex] = useState(0);
  const [healingData, setHealingData] = useState<HealingResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    checkApiKey();
  }, []);

  const checkApiKey = async () => {
    try {
      const selected = await (window as any).aistudio.hasSelectedApiKey();
      setHasKey(selected);
    } catch (e) {
      setHasKey(false);
    }
  };

  const handleSelectKey = async () => {
    try {
      await (window as any).aistudio.openSelectKey();
      setHasKey(true);
      setErrorMessage(null);
    } catch (e) {
      console.error("Failed to open key selector", e);
    }
  };

  const playSfx = (type: 'pop' | 'flow') => {
    const audio = new Audio();
    if (type === 'pop') audio.src = 'https://assets.mixkit.co/active_storage/sfx/2571/2571-preview.mp3';
    if (type === 'flow') audio.src = 'https://assets.mixkit.co/active_storage/sfx/1114/1114-preview.mp3';
    audio.play().catch(() => {});
  };

  const handleAddBubble = () => {
    if (inputText.trim() === '' || bubbles.length >= 7) return;
    const newBubble: MoodBubble = {
      id: Math.random().toString(36).substr(2, 9),
      text: inputText.trim(),
      size: 90 + Math.random() * 30,
    };
    setBubbles(prev => [...prev, newBubble]);
    setInputText('');
    playSfx('pop');
  };

  const startSorting = () => {
    if (bubbles.length === 0) return;
    setStage(AppStage.SORTING);
    setSortingIndex(0);
    setKeptBubbles([]);
    setErrorMessage(null);
  };

  const handleSwipe = (keep: boolean) => {
    const currentBubble = bubbles[sortingIndex];
    if (keep) {
      setKeptBubbles(prev => [...prev, currentBubble]);
      playSfx('flow');
    } else {
      playSfx('pop');
    }

    if (sortingIndex < bubbles.length - 1) {
      setSortingIndex(prev => prev + 1);
    } else {
      const newKept = keep ? [...keptBubbles, currentBubble] : keptBubbles;
      if (newKept.length > 1) {
        setBubbles(newKept);
        setKeptBubbles([]);
        setSortingIndex(0);
      } else if (newKept.length === 1) {
        triggerHealing(newKept[0]);
      } else {
        setBubbles([]);
        setStage(AppStage.VENTING);
      }
    }
  };

  const triggerHealing = async (finalBubble: MoodBubble) => {
    setStage(AppStage.HEALING);
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const result = await generateHealingContent(finalBubble.text);
      setHealingData(result);
    } catch (e: any) {
      console.error("Healing Trigger Error:", e);
      const msg = e.message || "";
      if (msg.includes("permission denied") || msg.includes("403") || msg.includes("not found")) {
        setErrorMessage("API 权限验证失败。请尝试重新选择有权限的 API Key。");
        setHasKey(false);
      } else {
        setErrorMessage("生成内容时遇到了一点小麻烦，请重试。");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const resetApp = () => {
    setBubbles([]);
    setKeptBubbles([]);
    setStage(AppStage.VENTING);
    setHealingData(null);
    setErrorMessage(null);
  };

  if (hasKey === false) {
    return (
      <div className="relative w-full h-full bg-gradient-to-b from-sky-50 to-white flex flex-col items-center justify-center p-8 text-center">
        <div className="w-24 h-24 bg-sky-500/10 rounded-full flex items-center justify-center mb-8 animate-pulse">
          <div className="w-12 h-12 bg-sky-500/20 rounded-full flex items-center justify-center">
            <div className="w-6 h-6 bg-sky-500 rounded-full" />
          </div>
        </div>
        <h1 className="text-3xl font-light text-sky-900 mb-4 tracking-widest">情绪气泡</h1>
        <p className="text-slate-500 mb-6 max-w-xs leading-relaxed">
          {errorMessage || "我们需要你选择一个有效的 API 密钥来开启 AI 治愈功能。"}
        </p>
        <p className="text-xs text-slate-400 mb-10">
          建议选择一个已绑定结算账户的项目密钥。
          <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="text-sky-500 underline ml-1">了解计费</a>
        </p>
        <button
          onClick={handleSelectKey}
          className="px-12 py-4 bg-sky-500 text-white rounded-full font-medium shadow-xl shadow-sky-200 active:scale-95 transition-all"
        >
          {errorMessage ? "重新选择密钥" : "开启治愈之旅"}
        </button>
      </div>
    );
  }

  if (hasKey === null) return null;

  return (
    <div className="relative w-full h-full overflow-hidden flex flex-col items-center justify-between text-slate-800">
      <div className={`absolute inset-0 transition-all duration-1000 -z-10 ${
        stage === AppStage.HEALING ? 'opacity-0' : 'opacity-100'
      }`}>
        <div className="absolute inset-0 bg-gradient-to-b from-sky-100 via-white to-sky-50 opacity-60 animate-pulse" style={{ animationDuration: '8s' }} />
      </div>

      <PhysicsWorld bubbles={bubbles} isVenting={stage === AppStage.VENTING} />

      {stage === AppStage.VENTING && (
        <div className="relative z-10 w-full h-full flex flex-col p-6 pt-12 pointer-events-none">
          <header className="text-center mb-8 pointer-events-auto">
            <h1 className="text-2xl font-light tracking-widest text-sky-900 mb-2">情绪气泡</h1>
            <p className="text-sm text-sky-600/70">吐露你的不快，让它漂浮</p>
          </header>

          <div className="flex-grow" />

          <div className="pointer-events-auto glass-panel rounded-3xl p-4 mb-8 w-full max-w-md mx-auto shadow-lg">
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddBubble()}
                placeholder={bubbles.length >= 7 ? "心装满了，先清理一下吧" : "在这里宣泄你的负能量..."}
                disabled={bubbles.length >= 7}
                className="flex-grow bg-transparent border-none outline-none text-slate-700 placeholder:text-slate-400 py-2 px-1 text-base"
              />
              <button 
                onClick={handleAddBubble}
                disabled={bubbles.length >= 7 || !inputText.trim()}
                className="w-10 h-10 rounded-full bg-sky-500 text-white flex items-center justify-center disabled:bg-slate-300 transition-colors shadow-lg active:scale-90"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
            </div>
          </div>

          <div className="flex justify-center mb-8 pointer-events-auto">
            <button
              onClick={startSorting}
              disabled={bubbles.length === 0}
              className="px-10 py-3 rounded-full bg-white/80 backdrop-blur-md text-sky-800 font-medium shadow-xl hover:shadow-2xl disabled:opacity-30 transition-all border border-white/50 active:scale-95"
            >
              开始梳理 ({bubbles.length}/7)
            </button>
          </div>
        </div>
      )}

      {stage === AppStage.SORTING && (
        <div className="relative z-20 w-full h-full flex flex-col items-center justify-center p-6 bg-sky-50/30">
          <div className="absolute top-12 text-center">
            <h2 className="text-lg text-sky-800/60 font-light">正在梳理情绪...</h2>
            <div className="mt-2 w-32 h-1 bg-sky-100 rounded-full overflow-hidden mx-auto">
               <div className="h-full bg-sky-400 transition-all duration-300" style={{ width: `${((sortingIndex) / bubbles.length) * 100}%` }} />
            </div>
          </div>

          <div className="relative w-full max-w-sm aspect-square flex items-center justify-center">
             <div className="absolute inset-0 bg-sky-200/20 rounded-full blur-3xl animate-pulse" />
             <div className="relative w-64 h-64 flex items-center justify-center text-center p-8 bg-white/60 backdrop-blur-2xl border border-white/80 rounded-full shadow-2xl transition-all animate-bounce" style={{ animationDuration: '4s' }}>
                <p className="text-sky-900 font-medium leading-relaxed text-lg">
                  {bubbles[sortingIndex]?.text}
                </p>
             </div>
          </div>

          <div className="fixed bottom-12 w-full max-w-md px-8 flex justify-between items-center">
            <button onClick={() => handleSwipe(false)} className="group flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-white shadow-lg flex items-center justify-center text-rose-400 active:scale-90 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </div>
              <span className="text-xs font-bold text-rose-400 uppercase tracking-widest">释放它</span>
            </button>
            <button onClick={() => handleSwipe(true)} className="group flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-sky-500 shadow-lg flex items-center justify-center text-white active:scale-90 transition-transform">
                <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </div>
              <span className="text-xs font-bold text-sky-500 uppercase tracking-widest">还在意</span>
            </button>
          </div>
        </div>
      )}

      {stage === AppStage.HEALING && (
        <div className="z-30 absolute inset-0 w-full h-full flex flex-col items-center justify-center bg-slate-950">
          {isLoading ? (
            <div className="flex flex-col items-center gap-6">
              <div className="w-12 h-12 border-2 border-sky-300/30 border-t-sky-300 rounded-full animate-spin" />
              <p className="text-sky-100/60 text-sm tracking-widest animate-pulse">正在为你定制治愈插画...</p>
            </div>
          ) : healingData ? (
            <div className="w-full h-full relative flex flex-col">
              <img src={healingData.imageUrl} className="absolute inset-0 w-full h-full object-cover opacity-70 transition-opacity duration-1000" alt="Healing" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/90" />
              <div className="z-10 mt-auto p-10 pb-20">
                <div className="mb-8">
                  <div className="w-8 h-1 bg-sky-400 mb-6" />
                  <p className="text-white text-xl md:text-2xl font-light leading-relaxed mb-10 italic text-shadow-lg">
                    “{healingData.text}”
                  </p>
                </div>
                <button onClick={resetApp} className="w-full py-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white font-medium hover:bg-white/20 transition-all active:scale-95 shadow-xl">
                  重拾平静，重新出发
                </button>
              </div>
            </div>
          ) : errorMessage && (
             <div className="p-8 text-center">
                <p className="text-white/60 mb-8">{errorMessage}</p>
                <button onClick={resetApp} className="px-8 py-3 rounded-full bg-white/10 text-white border border-white/20">
                   回到首页
                </button>
             </div>
          )}
        </div>
      )}

      <div className="fixed top-6 right-6 z-50">
          {stage !== AppStage.VENTING && (
            <button onClick={resetApp} className="p-2 rounded-full bg-white/20 backdrop-blur-md text-white/50 hover:text-white transition-colors active:scale-90">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path><path d="M3 3v5h5"></path></svg>
            </button>
          )}
      </div>
    </div>
  );
};

export default App;
