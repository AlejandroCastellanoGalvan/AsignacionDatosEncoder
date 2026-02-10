
import React, { useEffect, useState, useRef } from 'react';
import { Rack, TeamSession, AppStatus, Player } from './types';
import TeamSessionCard from './components/TeamSessionCard';
import { processRackCSV, downloadCSV } from './utils/csvProcessor';
import { Download, RefreshCcw, FileText, CheckCircle2, ChevronRight, Activity, ArrowLeft, PlusCircle, ClipboardList, History, Settings2, Save, AlertTriangle, XCircle, Clock, CalendarDays, UploadCloud, DownloadCloud, Copy, RotateCcw } from 'lucide-react';

type DayType = 'lunes' | 'miercoles';

/**
 * 📝 CONFIGURACIÓN INICIAL MAESTRA (EDITA ESTO CON TUS NOMBRES DEFINITIVOS)
 * Estos datos aparecerán por defecto a cualquier persona que abra la web.
 */
const CONFIGURACION_INICIAL_MAESTRA: Record<DayType, Rack[]> = {
  lunes: [
    { id: 2, sessions: [{ id: 'l1', teamName: 'EQUIPO 1', players: [], targetStartTime: '09:00', targetEndTime: '10:00' }] },
    { id: 3, sessions: [{ id: 'l2', teamName: 'EQUIPO 2', players: [], targetStartTime: '09:00', targetEndTime: '10:00' }] },
    { id: 4, sessions: [{ id: 'l3', teamName: 'EQUIPO 3', players: [], targetStartTime: '10:00', targetEndTime: '11:00' }] },
    { id: 5, sessions: [
      { id: 'l4', teamName: 'EQUIPO 4', players: [], targetStartTime: '11:00', targetEndTime: '12:00' },
      { id: 'l5', teamName: 'EQUIPO 5', players: [], targetStartTime: '12:00', targetEndTime: '13:00' }
    ] },
  ],
  miercoles: [
    { id: 2, sessions: [{ id: 'm1', teamName: 'EQUIPO 1', players: [], targetStartTime: '09:00', targetEndTime: '10:00' }] },
    { id: 3, sessions: [{ id: 'm2', teamName: 'EQUIPO 2', players: [], targetStartTime: '09:00', targetEndTime: '10:00' }] },
    { id: 4, sessions: [{ id: 'm3', teamName: 'EQUIPO 3', players: [], targetStartTime: '10:00', targetEndTime: '11:00' }] },
    { id: 5, sessions: [
      { id: 'm4', teamName: 'EQUIPO 4', players: [], targetStartTime: '11:00', targetEndTime: '12:00' },
      { id: 'm5', teamName: 'EQUIPO 5', players: [], targetStartTime: '12:00', targetEndTime: '13:00' }
    ] },
  ]
};

const App: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const getFormattedDate = () => {
    const d = new Date();
    return `${d.getFullYear()}${(d.getMonth() + 1).toString().padStart(2, '0')}${d.getDate().toString().padStart(2, '0')}`;
  };

  const [status, setStatus] = useState<AppStatus>(AppStatus.CONFIG);
  const [isTemplateMode, setIsTemplateMode] = useState(false);
  const [activeDay, setActiveDay] = useState<DayType>('lunes');
  
  const [racks, setRacks] = useState<Rack[]>([]);
  const [finalData, setFinalData] = useState<any[]>([]);
  const [finalHeaders, setFinalHeaders] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Carga inicial y cambio de día
  useEffect(() => {
    const storageKey = `force_lab_template_${activeDay}`;
    const savedTemplate = localStorage.getItem(storageKey);
    const targetRackIds = [2, 3, 4, 5];
    
    let templateData: Rack[];

    if (savedTemplate) {
      templateData = JSON.parse(savedTemplate);
      // Intentar migrar si hay IDs antiguos
      let filtered = templateData.filter(r => targetRackIds.includes(r.id));
      if (filtered.length < targetRackIds.length) {
        const legacy = templateData.filter(r => !targetRackIds.includes(r.id) && r.sessions.length > 0);
        targetRackIds.forEach((id, idx) => {
          if (!filtered.find(r => r.id === id) && legacy[idx]) filtered.push({ ...legacy[idx], id });
        });
        templateData = filtered;
      }
    } else {
      // SI NO HAY NADA EN LOCALSTORAGE, CARGAR LA MAESTRA
      templateData = CONFIGURACION_INICIAL_MAESTRA[activeDay];
    }

    // Asegurar que tenemos todos los racks 2-5
    const finalRacks = targetRackIds.map(id => {
      const existing = templateData.find(r => r.id === id);
      return existing ? {
        ...existing,
        data: undefined,
        fileName: undefined,
        actualSeriesCount: 0,
        sessions: existing.sessions.map(s => ({
          ...s,
          validation: undefined,
          players: s.players.map(p => ({ ...p, isPresent: true }))
        }))
      } : { id, sessions: [] };
    });

    setRacks(finalRacks.sort((a, b) => a.id - b.id));
  }, [activeDay]);

  // Guardar plantilla cuando cambia en modo edición
  useEffect(() => {
    if (isTemplateMode && racks.length > 0) {
      const storageKey = `force_lab_template_${activeDay}`;
      const dataToSave = racks.map(r => ({ ...r, data: undefined, fileName: undefined, actualSeriesCount: undefined }));
      localStorage.setItem(storageKey, JSON.stringify(dataToSave));
    }
  }, [racks, isTemplateMode, activeDay]);

  const factoryReset = () => {
    if (window.confirm("¿Estás seguro? Se borrarán todos tus cambios locales y se restaurarán los nombres definitivos del código fuente.")) {
      localStorage.removeItem(`force_lab_template_lunes`);
      localStorage.removeItem(`force_lab_template_miercoles`);
      window.location.reload();
    }
  };

  const exportFullBackup = () => {
    const backup = {
      lunes: JSON.parse(localStorage.getItem('force_lab_template_lunes') || '[]'),
      miercoles: JSON.parse(localStorage.getItem('force_lab_template_miercoles') || '[]'),
      version: '4.8',
      date: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Config_ForceLab_${getFormattedDate()}.json`;
    link.click();
  };

  const importBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const backup = JSON.parse(event.target?.result as string);
        if (backup.lunes) localStorage.setItem('force_lab_template_lunes', JSON.stringify(backup.lunes));
        if (backup.miercoles) localStorage.setItem('force_lab_template_miercoles', JSON.stringify(backup.miercoles));
        window.location.reload();
      } catch (err) {
        alert("Error al importar el archivo.");
      }
    };
    reader.readAsText(file);
  };

  const syncDays = () => {
    const otherDay = activeDay === 'lunes' ? 'miercoles' : 'lunes';
    if (window.confirm(`¿Copiar ${otherDay.toUpperCase()} a ${activeDay.toUpperCase()}?`)) {
      const otherData = localStorage.getItem(`force_lab_template_${otherDay}`);
      if (otherData) {
        localStorage.setItem(`force_lab_template_${activeDay}`, otherData);
        window.location.reload();
      }
    }
  };

  const resetToTemplate = () => {
    if (window.confirm(`¿Deseas restaurar la sesión del ${activeDay.toUpperCase()}?`)) {
      const storageKey = `force_lab_template_${activeDay}`;
      const savedTemplate = localStorage.getItem(storageKey);
      if (savedTemplate) {
        const template: Rack[] = JSON.parse(savedTemplate);
        setRacks(template.map(r => ({
          ...r,
          sessions: r.sessions.map(s => ({ ...s, players: s.players.map(p => ({ ...p, isPresent: true })), validation: undefined }))
        })));
      }
    }
  };

  const addTeamToRack = (rackId: number) => {
    if (!isTemplateMode) return;
    const newSession: TeamSession = { id: crypto.randomUUID(), teamName: `NUEVO EQUIPO`, players: [] };
    setRacks(prev => prev.map(r => r.id === rackId ? { ...r, sessions: [...r.sessions, newSession] } : r));
  };

  const updateSession = (rackId: number, sessionId: string, updated: TeamSession) => {
    setRacks(prev => prev.map(r => r.id === rackId ? { ...r, sessions: r.sessions.map(s => s.id === sessionId ? updated : s) } : r));
  };

  const removeSession = (rackId: number, sessionId: string) => {
    if (!isTemplateMode) return;
    setRacks(prev => prev.map(r => r.id === rackId ? { ...r, sessions: r.sessions.filter(s => s.id !== sessionId) } : r));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>, rackId: number) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const currentRack = racks.find(r => r.id === rackId);
    if (currentRack) {
      const { updatedSessions, actualSeriesCount } = processRackCSV(text, currentRack.sessions, rackId);
      setRacks(prev => prev.map(r => r.id === rackId ? { ...r, data: text, fileName: file.name, actualSeriesCount, sessions: updatedSessions } : r));
    }
  };

  const startProcessing = () => {
    setIsProcessing(true);
    setTimeout(() => {
      let combined: any[] = [];
      let lastHeaders: string[] = [];
      racks.forEach(rack => {
        if (rack.data) {
          const result = processRackCSV(rack.data, rack.sessions, rack.id);
          combined = [...combined, ...result.rows];
          lastHeaders = result.headers;
        }
      });
      setFinalData(combined);
      setFinalHeaders(lastHeaders);
      setStatus(AppStatus.RESULTS);
      setIsProcessing(false);
    }, 500);
  };

  const getExtendedProtocol = (rack: Rack) => {
    const protocol: any[] = [];
    const counts: Record<string, number> = {};
    rack.sessions.forEach(session => {
      const presentPlayers = session.players.filter(p => p.isPresent);
      const maxS = Math.max(...presentPlayers.map(p => p.seriesCount), 0);
      for (let s = 0; s < maxS; s++) {
        for (let p = 0; p < presentPlayers.length; p++) {
          const player = presentPlayers[p];
          if (s < player.seriesCount) {
            counts[player.id] = (counts[player.id] || 0) + 1;
            protocol.push({ name: player.name, team: session.teamName, seriesNum: counts[player.id], targetTime: session.targetStartTime });
          }
        }
      }
    });
    return protocol;
  };

  const renderConfig = () => (
    <div className="space-y-10 animate-in fade-in duration-500 pb-20">
      <div className={`p-4 rounded-3xl border transition-all duration-500 flex flex-wrap items-center justify-between gap-6 ${isTemplateMode ? 'bg-amber-900 border-amber-600 shadow-xl' : 'bg-white border-slate-200 shadow-sm'}`}>
        <div className="flex items-center gap-6">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg ${isTemplateMode ? 'bg-amber-500 text-amber-950' : 'bg-slate-100 text-slate-600'}`}><Settings2 size={24} /></div>
          <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button onClick={() => setActiveDay('lunes')} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeDay === 'lunes' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>Lunes</button>
            <button onClick={() => setActiveDay('miercoles')} className={`px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${activeDay === 'miercoles' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-slate-600'}`}>Miércoles</button>
          </div>
          <div>
            <h3 className={`font-black text-sm uppercase tracking-wider ${isTemplateMode ? 'text-white' : 'text-slate-800'}`}>{isTemplateMode ? `Plantilla ${activeDay}` : `Sesión ${activeDay}`}</h3>
            <p className={`text-[10px] font-bold ${isTemplateMode ? 'text-amber-200' : 'text-slate-400'}`}>{isTemplateMode ? 'Configura los nombres definitivos aquí.' : 'Marca asistencia antes de subir CSVs.'}</p>
          </div>
        </div>
        <div className="flex gap-3">
          {isTemplateMode && (
            <>
              <button onClick={factoryReset} className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all"><RotateCcw size={14} /> Reset Fábrica</button>
              <button onClick={syncDays} className="flex items-center gap-2 px-4 py-2 bg-white/10 text-white border border-white/20 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-white/20 transition-all"><Copy size={14} /> Copiar día</button>
            </>
          )}
          {!isTemplateMode && <button onClick={resetToTemplate} className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-800"><RefreshCcw size={14} /> Restaurar Día</button>}
          <button onClick={() => setIsTemplateMode(!isTemplateMode)} className={`flex items-center gap-2 px-6 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${isTemplateMode ? 'bg-white text-amber-900 shadow-xl' : 'bg-amber-600 text-white hover:bg-amber-700'}`}>
            {isTemplateMode ? <><Save size={14} /> Guardar Cambios</> : <><Settings2 size={14} /> Editar Nombres</>}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {racks.map(rack => {
          const protocol = getExtendedProtocol(rack);
          const hasError = rack.sessions.some(s => s.validation?.status !== 'ok' && s.validation?.actualSeries !== 0);
          const actualCount = rack.actualSeriesCount || 0;
          return (
            <div key={rack.id} className="space-y-4">
              <div className="flex items-center justify-between px-2">
                <div className="flex items-center gap-2">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs ${isTemplateMode ? 'bg-amber-500 text-white' : activeDay === 'lunes' ? 'bg-blue-600' : 'bg-indigo-600'} text-white shadow-sm`}>{rack.id}</div>
                  <h1 className="font-black text-slate-800 text-sm uppercase">Rack {rack.id}</h1>
                </div>
                {isTemplateMode && <button onClick={() => addTeamToRack(rack.id)} className="text-[10px] font-black text-blue-600 uppercase flex items-center gap-1 hover:text-blue-800 transition-colors"><PlusCircle size={14} /> Equipo</button>}
              </div>
              <div className="space-y-4 min-h-[100px]">
                {rack.sessions.map(session => (
                  <TeamSessionCard key={session.id} session={session} isTemplateMode={isTemplateMode} onUpdate={(updated) => updateSession(rack.id, session.id, updated)} onRemove={() => removeSession(rack.id, session.id)} />
                ))}
              </div>
              <div className={`bg-white border rounded-2xl p-4 shadow-sm ${actualCount > protocol.length ? 'border-red-400' : hasError ? 'border-amber-400' : 'border-slate-200'}`}>
                <div className="flex items-center justify-between mb-3 border-b border-slate-50 pb-2">
                  <div className="flex items-center gap-2"><ClipboardList size={14} className="text-blue-600" /><span className="text-[10px] font-black uppercase text-slate-800">Protocolo</span></div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">{protocol.length} Series</span>
                </div>
                <div className="space-y-1 max-h-[250px] overflow-y-auto custom-scrollbar">
                  {protocol.map((p, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-[10px] p-2 bg-slate-50 rounded-lg border border-slate-100">
                      <div className="w-5 h-5 bg-white border border-slate-200 rounded flex items-center justify-center font-black text-slate-300">{idx + 1}</div>
                      <div className="flex-1 min-w-0 flex flex-col"><span className="font-bold text-slate-700 truncate">{p.name}</span>{p.targetTime && <div className="text-[8px] text-slate-400 font-black uppercase tracking-tighter">@{p.targetTime}</div>}</div>
                      <div className="shrink-0 font-black text-blue-500">S{p.seriesNum}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-3xl shadow-xl border border-slate-100 p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8 border-b border-slate-50 pb-6">
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 ${activeDay === 'lunes' ? 'bg-blue-600' : 'bg-indigo-600'} text-white rounded-2xl flex items-center justify-center shadow-lg`}><History size={24} /></div>
            <div><h2 className="text-2xl font-black text-slate-800 tracking-tight">Archivos CSV - {activeDay.toUpperCase()}</h2><p className="text-sm text-slate-500 font-medium">Sube los datos de los racks 2, 3, 4 y 5.</p></div>
          </div>
          <div className="flex gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
            <button onClick={exportFullBackup} className="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm"><DownloadCloud size={14} className="text-blue-600" /> Exportar</button>
            <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-slate-50 transition-all shadow-sm"><UploadCloud size={14} className="text-emerald-600" /> Importar</button>
            <input type="file" ref={fileInputRef} onChange={importBackup} accept=".json" className="hidden" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {racks.map(rack => (
            <div key={`up-${rack.id}`}>
              <input type="file" accept=".csv" onChange={(e) => handleFileUpload(e, rack.id)} className="hidden" id={`f-${rack.id}`} />
              <label htmlFor={`f-${rack.id}`} className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-slate-200 rounded-3xl cursor-pointer hover:border-blue-400 hover:bg-slate-50 transition-all">
                {rack.fileName ? <div className="text-center"><CheckCircle2 className="text-emerald-500 mx-auto mb-2" size={32} /><span className="block text-xs font-black truncate w-32">{rack.fileName}</span></div> : <div className="text-center"><FileText className="text-slate-300 mx-auto mb-2" size={32} /><span className="text-xs font-black text-slate-500 uppercase block">Rack {rack.id}</span></div>}
              </label>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-center">
        <button onClick={startProcessing} disabled={!racks.some(r => r.data) || isProcessing || isTemplateMode} className={`flex items-center gap-4 px-16 py-6 rounded-3xl font-black text-xl shadow-2xl transition-all ${isProcessing ? 'bg-slate-200' : 'bg-slate-900 text-white hover:bg-blue-600 hover:scale-105 active:scale-95 disabled:opacity-30'}`}>
          {isProcessing ? <><RefreshCcw className="animate-spin" size={24} /> PROCESANDO...</> : <>UNIFICAR DATOS <ChevronRight size={24} /></>}
        </button>
      </div>
    </div>
  );

  const renderResultsBody = () => (
    <div className="space-y-6 animate-in slide-in-from-bottom-8 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button onClick={() => setStatus(AppStatus.CONFIG)} className="p-3 bg-white border border-slate-200 text-slate-600 rounded-2xl shadow-sm hover:bg-slate-50 transition-colors"><ArrowLeft size={20} /></button>
          <div><h2 className="text-2xl font-black text-slate-800 tracking-tight">Consolidado - {activeDay.toUpperCase()}</h2><p className="text-sm text-slate-500 font-medium">Resultados unificados Racks 2, 3, 4 y 5.</p></div>
        </div>
        <button onClick={() => downloadCSV(finalData, `Estudio_${activeDay}_${getFormattedDate()}.csv`, finalHeaders)} className="flex items-center gap-3 px-8 py-4 bg-emerald-600 text-white rounded-2xl font-black shadow-xl hover:bg-emerald-700 transition-colors"><Download size={20} /> DESCARGAR CSV FINAL</button>
      </div>
      <div className="bg-white rounded-3xl shadow-xl border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto max-h-[650px] custom-scrollbar">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white border-b border-slate-100 z-10">
              <tr><th className="px-6 py-4 font-black text-slate-400 uppercase text-[10px]">Atleta</th><th className="px-6 py-4 font-black text-slate-400 uppercase text-[10px]">Equipo</th><th className="px-6 py-4 font-black text-slate-400 uppercase text-[10px]">Rack</th><th className="px-6 py-4 font-black text-slate-400 uppercase text-[10px]">Nº Serie</th><th className="px-6 py-4 font-black text-slate-400 uppercase text-[10px]">Nº Rep.</th><th className="px-6 py-4 font-black text-slate-400 uppercase text-[10px]">VMP (m/s)</th><th className="px-6 py-4 font-black text-emerald-600 uppercase text-[10px]">% Pérdida</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {finalData.map((row, idx) => (
                <tr key={idx} className={`hover:bg-slate-50/50 transition-colors ${row._NombreVisible?.includes('EXCEDENTE') ? 'bg-red-50/30' : ''}`}>
                  <td className={`px-6 py-4 font-bold ${row._NombreVisible?.includes('EXCEDENTE') ? 'text-red-400 italic' : 'text-slate-900'}`}>{row._NombreVisible}</td>
                  <td className="px-6 py-4 text-[10px] font-mono font-bold text-slate-400 uppercase">{row._EquipoVisible}</td>
                  <td className="px-6 py-4"><span className="px-2 py-0.5 bg-slate-100 rounded-md text-[10px] font-black text-slate-600">{row._Rack}</span></td>
                  <td className={`px-6 py-4 font-black ${row._NombreVisible?.includes('EXCEDENTE') ? 'text-slate-300' : 'text-blue-500'}`}>S{row._SeriesNumFinal}</td>
                  <td className="px-6 py-4 font-black text-slate-400">R{row._RepNum}</td>
                  <td className="px-6 py-4 font-black text-slate-900">{row['Velocidad principal (m/s)'] || row['Velocidad principal [VMP/VM] (m/s)'] || '-'}</td>
                  <td className="px-6 py-4"><span className={`px-2 py-1 rounded-full text-[10px] font-black ${parseFloat(row['% Pérdida VMP']?.replace(',','.') || '0') > 10 ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>{row['% Pérdida VMP']}%</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc]">
      <header className="bg-white border-b border-slate-100 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 ${activeDay === 'lunes' ? 'bg-blue-600' : 'bg-indigo-600'} rounded-2xl flex items-center justify-center text-white shadow-xl transition-colors duration-500`}><Activity size={24} strokeWidth={3} /></div>
            <div><h1 className="text-xl font-[900] text-slate-900 tracking-tighter leading-none">FORCE<span className="text-blue-600">LAB</span></h1><p className="text-[10px] text-slate-400 font-black uppercase tracking-[0.3em] mt-1">Multi-Rack Investigación v4.8</p></div>
          </div>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-4 py-1.5 rounded-full border text-[10px] font-black uppercase tracking-widest transition-all duration-500 ${activeDay === 'lunes' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-indigo-50 border-indigo-200 text-indigo-700'}`}><CalendarDays size={14} /> {activeDay}</div>
          </div>
        </div>
      </header>
      <main className="max-w-[1600px] mx-auto px-6 pt-10">{status === AppStatus.CONFIG ? renderConfig() : renderResultsBody()}</main>
      <style>{`.custom-scrollbar::-webkit-scrollbar { width: 4px; } .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }`}</style>
    </div>
  );
};

export default App;
