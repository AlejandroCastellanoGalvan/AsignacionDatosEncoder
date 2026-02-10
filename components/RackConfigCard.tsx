
import React from 'react';
import { Rack, Player } from '../types';
import { UserPlus, UserMinus, CheckCircle2, Circle, ListOrdered, Dumbbell } from 'lucide-react';

interface RackConfigCardProps {
  rack: Rack;
  onUpdatePlayers: (rackId: number, players: Player[]) => void;
  onUpdateSeries: (rackId: number, count: number) => void;
}

const RackConfigCard: React.FC<RackConfigCardProps> = ({ rack, onUpdatePlayers, onUpdateSeries }) => {
  const [newName, setNewName] = React.useState('');
  
  // Fix for line 14: Derive players from the first session since Rack interface has sessions, not players directly
  const players = rack.sessions[0]?.players || [];
  const presentPlayers = players.filter(p => p.isPresent);

  const addPlayer = () => {
    if (!newName.trim()) return;
    // Fix for line 19: Use derived players list and add missing seriesCount
    const updated = [
      ...players,
      { id: crypto.randomUUID(), name: newName.trim(), isPresent: true, seriesCount: 3 }
    ];
    onUpdatePlayers(rack.id, updated);
    setNewName('');
  };

  const toggleAttendance = (playerId: string) => {
    // Fix for line 27: Use derived players list
    const updated = players.map(p => 
      p.id === playerId ? { ...p, isPresent: !p.isPresent } : p
    );
    onUpdatePlayers(rack.id, updated);
  };

  const removePlayer = (playerId: string) => {
    // Fix for line 34: Use derived players list
    onUpdatePlayers(rack.id, players.filter(p => p.id !== playerId));
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-full overflow-hidden group hover:border-blue-400 transition-all">
      <div className="bg-slate-50 border-b border-slate-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black shadow-lg shadow-slate-200">
              {rack.id}
            </div>
            <div>
              <h3 className="font-bold text-slate-800 leading-none">RACK {rack.id}</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Encoder Lineal</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-sm font-bold text-blue-600">{presentPlayers.length} Jugadores</div>
            <div className="text-[10px] text-slate-400 uppercase">Presentes</div>
          </div>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col gap-4">
        {/* Input Jugador */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Añadir jugador..."
            className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
            onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
          />
          <button
            onClick={addPlayer}
            className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
          >
            <UserPlus size={18} />
          </button>
        </div>

        {/* Lista de Jugadores */}
        <div className="space-y-1.5 flex-1 max-h-[220px] overflow-y-auto pr-1">
          {/* Fix for line 78: Use derived players list */}
          {players.map((player) => (
            <div 
              key={player.id}
              className={`flex items-center justify-between p-2 rounded-xl border transition-all ${
                player.isPresent 
                  ? 'bg-white border-slate-100 shadow-sm' 
                  : 'bg-slate-50 border-dashed border-slate-200 opacity-60'
              }`}
            >
              <div className="flex items-center gap-3">
                <button onClick={() => toggleAttendance(player.id)} className="transition-transform active:scale-90">
                  {player.isPresent ? (
                    <CheckCircle2 className="text-emerald-500" size={20} />
                  ) : (
                    <Circle className="text-slate-300" size={20} />
                  )}
                </button>
                <span className={`text-sm font-semibold text-slate-700 ${!player.isPresent && 'line-through text-slate-400'}`}>
                  {player.name}
                </span>
              </div>
              <button 
                onClick={() => removePlayer(player.id)}
                className="p-1 text-slate-300 hover:text-red-500 transition-colors"
              >
                <UserMinus size={16} />
              </button>
            </div>
          ))}
          {/* Fix for line 107: Use derived players list */}
          {players.length === 0 && (
            <div className="h-32 flex flex-col items-center justify-center border-2 border-dashed border-slate-100 rounded-2xl text-slate-400">
              <Dumbbell size={24} className="mb-2 opacity-20" />
              <p className="text-[10px] uppercase font-bold tracking-wider">Vacío</p>
            </div>
          )}
        </div>

        {/* Preview de Rotación */}
        {presentPlayers.length > 0 && (
          <div className="bg-blue-50/50 rounded-xl p-3 border border-blue-100">
            <div className="flex items-center gap-2 mb-2">
              <ListOrdered size={14} className="text-blue-600" />
              <span className="text-[10px] font-bold text-blue-600 uppercase">Orden de Series (Teórico)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[0, 1, 2, 3, 4].map(idx => (
                <div key={idx} className="flex flex-col items-center bg-white border border-blue-100 rounded px-2 py-1 min-w-[50px] shadow-sm">
                  <span className="text-[9px] font-black text-blue-400">S{idx + 1}</span>
                  <span className="text-[10px] font-bold text-slate-700 truncate max-w-[40px]">
                    {presentPlayers[idx % presentPlayers.length].name}
                  </span>
                </div>
              ))}
              <div className="flex items-center px-1 text-blue-400 text-xs">...</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RackConfigCard;
