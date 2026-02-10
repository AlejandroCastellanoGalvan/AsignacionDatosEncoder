
import React from 'react';
import { TeamSession, Player } from '../types';
import { UserPlus, UserMinus, CheckCircle2, Circle, Users, Trash2, Clock, AlertCircle, CheckCircle, Timer, AlertTriangle } from 'lucide-react';

interface TeamSessionCardProps {
  session: TeamSession;
  onUpdate: (updated: TeamSession) => void;
  onRemove: () => void;
  isTemplateMode: boolean;
}

const TeamSessionCard: React.FC<TeamSessionCardProps> = ({ session, onUpdate, onRemove, isTemplateMode }) => {
  const [newName, setNewName] = React.useState('');
  const [showClockConfig, setShowClockConfig] = React.useState(false);

  const addPlayer = () => {
    if (!newName.trim()) return;
    const updatedPlayers = [
      ...session.players,
      { id: crypto.randomUUID(), name: newName.trim(), isPresent: true, seriesCount: 3 }
    ];
    onUpdate({ ...session, players: updatedPlayers });
    setNewName('');
  };

  const updatePlayerSeries = (playerId: string, delta: number) => {
    const updatedPlayers = session.players.map(p => 
      p.id === playerId ? { ...p, seriesCount: Math.max(1, p.seriesCount + delta) } : p
    );
    onUpdate({ ...session, players: updatedPlayers });
  };

  const toggleAttendance = (playerId: string) => {
    const updatedPlayers = session.players.map(p => 
      p.id === playerId ? { ...p, isPresent: !p.isPresent } : p
    );
    onUpdate({ ...session, players: updatedPlayers });
  };

  const removePlayerPermanently = (playerId: string) => {
    if (!isTemplateMode) return;
    onUpdate({ ...session, players: session.players.filter(p => p.id !== playerId) });
  };

  const val = session.validation;
  const hasExcessAuditoria = (val?.excessSeries || 0) > 0;
  const isDeficitAuditoria = val && val.actualSeries < val.expectedSeries;

  return (
    <div className={`bg-white border rounded-xl overflow-hidden shadow-sm transition-all duration-300 ${
      val?.status === 'error' ? 'border-red-400 ring-2 ring-red-50' :
      val?.status === 'warning' || hasExcessAuditoria || isDeficitAuditoria ? 'border-amber-400 ring-2 ring-amber-50' :
      isTemplateMode ? 'border-amber-200' : 'border-slate-200'
    }`}>
      {/* Header */}
      <div className={`${
        val?.status === 'error' ? 'bg-red-600' :
        val?.status === 'warning' || hasExcessAuditoria || isDeficitAuditoria ? 'bg-amber-600' :
        isTemplateMode ? 'bg-amber-800' : 'bg-slate-900'
      } px-3 py-2 flex justify-between items-center transition-colors`}>
        <div className="flex items-center gap-2 overflow-hidden flex-1">
          <Users size={12} className="text-white/60 shrink-0" />
          <input 
            className="bg-transparent font-black text-[10px] uppercase text-white focus:outline-none focus:bg-white/10 px-1 rounded transition-colors w-24"
            value={session.teamName}
            disabled={!isTemplateMode}
            onChange={(e) => onUpdate({ ...session, teamName: e.target.value })}
          />
          {session.targetStartTime && (
            <div className="flex items-center gap-1 bg-white/20 px-1.5 py-0.5 rounded-full">
              <Clock size={8} className="text-white" />
              <span className="text-[8px] font-black text-white">{session.targetStartTime}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setShowClockConfig(!showClockConfig)}
            className={`p-1 rounded transition-colors ${showClockConfig ? 'bg-white/20' : 'hover:bg-white/10'}`}
            title="Configurar Horario Objetivo"
          >
            <Timer size={14} className={session.targetStartTime ? "text-blue-300" : "text-white/60"} />
          </button>
          {val && (
            <span className="text-[9px] font-black text-white bg-black/20 px-1.5 py-0.5 rounded shrink-0">
              {val.actualSeries}/{val.expectedSeries} S
            </span>
          )}
          {isTemplateMode && (
             <button onClick={onRemove} className="text-white/40 hover:text-white transition-colors">
               <Trash2 size={12} />
             </button>
          )}
        </div>
      </div>

      {/* Clock Configuration Panel */}
      {showClockConfig && (
        <div className="p-3 bg-slate-50 border-b border-slate-100 animate-in slide-in-from-top-2 duration-200">
          <div className="flex flex-col gap-2">
            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Ventana Horaria Auditoría</span>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <p className="text-[7px] font-bold text-slate-400 mb-0.5 uppercase">Inicio</p>
                <input 
                  type="time" 
                  value={session.targetStartTime || ''} 
                  onChange={(e) => onUpdate({...session, targetStartTime: e.target.value})}
                  className="w-full text-[10px] font-bold p-1 bg-white border border-slate-200 rounded"
                />
              </div>
              <div className="flex-1">
                <p className="text-[7px] font-bold text-slate-400 mb-0.5 uppercase">Fin</p>
                <input 
                  type="time" 
                  value={session.targetEndTime || ''} 
                  onChange={(e) => onUpdate({...session, targetEndTime: e.target.value})}
                  className="w-full text-[10px] font-bold p-1 bg-white border border-slate-200 rounded"
                />
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="p-3 space-y-2">
        {/* Diagnóstico Real (Resultado del CSV) */}
        {val && (val.actualSeries > 0 || hasExcessAuditoria) && (
          <div className={`flex flex-col gap-1 p-2 rounded-lg text-[9px] font-black uppercase ${
            val.status === 'ok' && !hasExcessAuditoria ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
          }`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Clock size={12} />
                <span>Ejecución: {val.startTime} - {val.endTime}</span>
              </div>
              {val.status === 'ok' && !hasExcessAuditoria ? <CheckCircle size={12} /> : <AlertCircle size={12} />}
            </div>
            {hasExcessAuditoria && (
              <div className="flex items-center gap-1 text-[8px] text-red-600 border-t border-red-100 mt-1 pt-1 italic font-black animate-pulse">
                <AlertTriangle size={10} />
                AUDITORÍA: {val.excessSeries + val.expectedSeries} SERIES GRABADAS EN ESTA FRANJA (ESPERABAS {val.expectedSeries})
              </div>
            )}
            {isDeficitAuditoria && !hasExcessAuditoria && (
              <div className="flex items-center gap-1 text-[8px] text-amber-600 border-t border-amber-100 mt-1 pt-1 italic font-black">
                <AlertTriangle size={10} />
                AUDITORÍA: FALTAN {val.expectedSeries - val.actualSeries} SERIES POR ASIGNAR EN ESTE GRUPO
              </div>
            )}
          </div>
        )}

        {isTemplateMode && (
          <div className="flex gap-1">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Añadir atleta..."
              className="flex-1 px-2 py-1.5 text-[10px] font-bold bg-slate-50 border border-slate-200 rounded focus:outline-none focus:border-blue-400 transition-colors"
              onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
            />
            <button onClick={addPlayer} className="p-1.5 bg-amber-600 text-white rounded hover:bg-amber-700 transition-colors shadow-sm"><UserPlus size={14} /></button>
          </div>
        )}

        <div className="space-y-1 max-h-[200px] overflow-y-auto custom-scrollbar pr-1">
          {session.players.map(p => (
            <div key={p.id} className={`flex items-center justify-between p-1.5 rounded-lg border transition-all ${!p.isPresent ? 'bg-slate-50 border-slate-50 opacity-40' : 'bg-white border-slate-100 hover:border-slate-300'}`}>
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <button onClick={() => toggleAttendance(p.id)} className="shrink-0 transition-transform active:scale-90">
                  {p.isPresent ? <CheckCircle2 size={14} className="text-emerald-500" /> : <Circle size={14} className="text-slate-300" />}
                </button>
                <span className="text-[10px] font-bold truncate text-slate-700">{p.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center bg-slate-50 rounded px-1.5 py-0.5 gap-2 border border-slate-100">
                  <button onClick={() => updatePlayerSeries(p.id, -1)} className="text-[10px] font-black text-slate-300 hover:text-slate-500">-</button>
                  <span className="text-[10px] font-black text-blue-600">{p.seriesCount}</span>
                  <button onClick={() => updatePlayerSeries(p.id, 1)} className="text-[10px] font-black text-slate-300 hover:text-slate-500">+</button>
                </div>
                {isTemplateMode && (
                   <button onClick={() => removePlayerPermanently(p.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                     <Trash2 size={12} />
                   </button>
                )}
              </div>
            </div>
          ))}
          {session.players.length === 0 && (
            <div className="py-4 text-center text-[9px] font-black text-slate-300 uppercase italic">Sin atletas</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamSessionCard;
