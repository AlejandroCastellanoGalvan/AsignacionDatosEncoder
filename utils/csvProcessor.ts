
import { TeamSession } from '../types';

const checkTimeOverlap = (time: string, start?: string, end?: string): boolean => {
  if (!start || !end) return false;
  const t = time.length === 5 ? `${time}:00` : time;
  const s = start.length === 5 ? `${start}:00` : start;
  const e = end.length === 5 ? `${end}:00` : end;
  return t >= s && t <= e;
};

const sanitizeHeader = (h: string): string => {
  let clean = h.trim();
  clean = clean.replace(/N/g, 'Nº');
  clean = clean.replace(/mxima/g, 'máxima');
  clean = clean.replace(/Repeticin/g, 'Repetición');
  clean = clean.replace(/Repetici/g, 'Repetición');
  clean = clean.replace(/Prdida/g, 'Pérdida');
  
  const lower = clean.toLowerCase();
  if (lower.includes('fecha repeti')) return 'Hora';
  if (lower.includes('repetici') && !lower.includes('fecha')) return 'Nº Repetición';
  if (lower.includes('serie') && !lower.includes('fecha')) return 'Nº Serie';
  if (lower.includes('velocidad principal') || lower.includes('vmp')) return 'Velocidad principal (m/s)';
  if (lower.includes('velocidad m') && lower.includes('xima')) return 'Velocidad máxima (m/s)';
  if (lower.includes('peso')) return 'Peso (kg)';
  if (lower.includes('atleta')) return 'Atleta';
  if (lower.includes('apellido') || lower.includes('equipo')) return 'Equipo';
  return clean;
};

const parseVMP = (val: string): number => {
  if (!val) return 0;
  return parseFloat(val.replace(',', '.'));
};

export const processRackCSV = (
  csvContent: string,
  sessions: TeamSession[],
  rackId: number
): { rows: any[], headers: string[], actualSeriesCount: number, updatedSessions: TeamSession[] } => {
  const lines = csvContent.split(/\r?\n/).filter(l => l.trim().length > 0);
  let headerIdx = 0;
  for (let i = 0; i < Math.min(lines.length, 15); i++) {
    if (lines[i].toLowerCase().includes('serie') || lines[i].toLowerCase().includes('atleta')) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = lines[headerIdx].split(';').map(h => h.trim());
  const originalHeaders = rawHeaders.map(sanitizeHeader);

  const nameIdx = originalHeaders.findIndex(h => h === 'Atleta');
  const teamIdx = originalHeaders.findIndex(h => h === 'Equipo');
  const seriesIdx = originalHeaders.findIndex(h => h === 'Nº Serie');
  const repIdx = originalHeaders.findIndex(h => h === 'Nº Repetición');
  const timeIdx = originalHeaders.findIndex(h => h === 'Hora');
  const vmpIdx = originalHeaders.findIndex(h => h.includes('Velocidad principal'));

  const dataRows = lines.slice(headerIdx + 1).map(line => {
    const values = line.split(';');
    const rowObj: any = {};
    rawHeaders.forEach((header, index) => {
      rowObj[header] = values[index]?.trim() || '';
    });
    return rowObj;
  });

  const seriesKey = rawHeaders[seriesIdx];
  const timeKey = rawHeaders[timeIdx];

  // 1. Extraer todas las series únicas del archivo en orden
  const uniqueSeriesInFile: string[] = [];
  const timeBySeries: Record<string, string> = {};
  dataRows.forEach(row => {
    const sId = row[seriesKey];
    if (sId && !uniqueSeriesInFile.includes(sId)) {
      uniqueSeriesInFile.push(sId);
      timeBySeries[sId] = row[timeKey] || '00:00:00';
    }
  });

  // 2. Crear el protocolo secuencial plano para todo el Rack
  const fullProtocol: { playerId: string, playerName: string, teamName: string, sessionId: string, seriesNum: number }[] = [];
  sessions.forEach(session => {
    const presentPlayers = session.players.filter(p => p.isPresent);
    const maxS = Math.max(...presentPlayers.map(p => p.seriesCount), 0);
    const pCounts: Record<string, number> = {};
    for (let s = 0; s < maxS; s++) {
      for (let p = 0; p < presentPlayers.length; p++) {
        const player = presentPlayers[p];
        if (s < player.seriesCount) {
          pCounts[player.id] = (pCounts[player.id] || 0) + 1;
          fullProtocol.push({
            playerId: player.id,
            playerName: player.name,
            teamName: session.teamName,
            sessionId: session.id,
            seriesNum: pCounts[player.id]
          });
        }
      }
    }
  });

  // 3. Asignación SECUENCIAL (Ignorando el tiempo para la asignación)
  const mapaSerieResult: Record<string, any> = {};
  uniqueSeriesInFile.forEach((sId, index) => {
    const proto = fullProtocol[index];
    const time = timeBySeries[sId];
    
    if (proto) {
      mapaSerieResult[sId] = {
        name: proto.playerName,
        team: proto.teamName,
        seriesNum: proto.seriesNum,
        sessionId: proto.sessionId,
        assigned: true
      };
    } else {
      // Es un excedente: Buscar si su hora cae en algún equipo para etiquetarlo
      let originTeam = "SIN EQUIPO";
      const sessionMatch = sessions.find(s => checkTimeOverlap(time, s.targetStartTime, s.targetEndTime));
      if (sessionMatch) originTeam = sessionMatch.teamName;

      mapaSerieResult[sId] = {
        name: `EXCEDENTE (${originTeam})`,
        team: originTeam,
        seriesNum: index + 1,
        assigned: false
      };
    }
  });

  // 4. Auditoría de Tiempos (Solo para avisos visuales)
  const updatedSessions = JSON.parse(JSON.stringify(sessions)) as TeamSession[];
  updatedSessions.forEach(session => {
    const expected = fullProtocol.filter(p => p.sessionId === session.id).length;
    // Contar cuántas series en el CSV REALMENTE están en este rango horario
    const countInTime = uniqueSeriesInFile.filter(sId => 
      checkTimeOverlap(timeBySeries[sId], session.targetStartTime, session.targetEndTime)
    ).length;

    // Series que le fueron asignadas secuencialmente
    const assignedSeries = Object.values(mapaSerieResult).filter(v => v.sessionId === session.id);
    const actual = assignedSeries.length;
    
    let startTime = '--:--';
    let endTime = '--:--';
    if (assignedSeries.length > 0) {
      const firstId = uniqueSeriesInFile[fullProtocol.findIndex(p => p.sessionId === session.id)];
      const lastId = uniqueSeriesInFile[fullProtocol.findIndex(p => p.sessionId === session.id) + actual - 1];
      startTime = timeBySeries[firstId] || '--:--';
      endTime = timeBySeries[lastId] || '--:--';
    }

    session.validation = {
      expectedSeries: expected,
      actualSeries: actual,
      excessSeries: countInTime > expected ? countInTime - expected : 0, // Diferencia de auditoría
      startTime,
      endTime,
      status: (actual === expected && countInTime === expected) ? 'ok' : 'warning'
    };
  });

  // 5. Construir filas procesadas
  let processedRows = dataRows.map(row => {
    const sId = row[seriesKey];
    const info = mapaSerieResult[sId];
    const newRow = { ...row };
    
    if (info) {
      if (nameIdx !== -1) newRow[rawHeaders[nameIdx]] = info.name;
      if (teamIdx !== -1) newRow[rawHeaders[teamIdx]] = info.team;
      if (seriesIdx !== -1) newRow[rawHeaders[seriesIdx]] = info.seriesNum.toString();
      newRow._NombreVisible = info.name;
      newRow._EquipoVisible = info.team;
      newRow._SeriesNumFinal = info.seriesNum;
      newRow._assignedKey = `${info.name}_${info.team}_S${info.seriesNum}`;
    }
    newRow._Rack = `Rack ${rackId}`;
    return newRow;
  });

  // Recalcular repeticiones y pérdidas
  let lastKey = "";
  let repCounter = 0;
  const rawRepKey = rawHeaders[repIdx] || 'Nº Repetición';
  const rawVmpKey = rawHeaders[vmpIdx] || 'Velocidad principal (m/s)';

  processedRows = processedRows.map(row => {
    if (row._assignedKey !== lastKey) {
      repCounter = 1;
      lastKey = row._assignedKey;
    } else {
      repCounter++;
    }
    row[rawRepKey] = repCounter.toString();
    row._RepNum = repCounter;
    return row;
  });

  const maxVmpPerSeries: Record<string, number> = {};
  processedRows.forEach(row => {
    const vmp = parseVMP(row[rawVmpKey]);
    if (!maxVmpPerSeries[row._assignedKey] || vmp > maxVmpPerSeries[row._assignedKey]) {
      maxVmpPerSeries[row._assignedKey] = vmp;
    }
  });

  processedRows = processedRows.map(row => {
    const vmp = parseVMP(row[rawVmpKey]);
    const maxVmp = maxVmpPerSeries[row._assignedKey] || 0;
    const loss = maxVmp > 0 ? (1 - (vmp / maxVmp)) * 100 : 0;
    row['% Pérdida VMP'] = loss.toFixed(2).replace('.', ',');
    return row;
  });

  const finalHeaders = rawHeaders.filter((_, idx) => idx !== 3 && idx !== 8 && idx !== 10);
  if (!finalHeaders.includes('% Pérdida VMP')) finalHeaders.push('% Pérdida VMP');

  return { rows: processedRows, headers: finalHeaders, actualSeriesCount: uniqueSeriesInFile.length, updatedSessions };
};

export const downloadCSV = (data: any[], filename: string, headers: string[]) => {
  const csvRows = [
    headers.join(';'),
    ...data.map(row => headers.map(header => {
      const val = row[header] ?? '';
      return typeof val === 'string' && val.includes(';') ? `"${val}"` : val;
    }).join(';'))
  ];
  const blob = new Blob(["\uFEFF" + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
};
