export const getTipoTrabajoColor = (tipo: string) => {
  switch (tipo?.toLowerCase()) {
    case 'instalacion': return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-200';
    case 'falla': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-200';
    case 'retiro': return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/50 dark:text-orange-200';
    case 'traslado': return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/50 dark:text-purple-200';
    case 'upgrade': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-200';
    case 'cambio_equipo': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/50 dark:text-yellow-200';
    default: return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200';
  }
};

export const getTipoTrabajoHex = (tipo: string) => {
  switch (tipo?.toLowerCase()) {
    case 'instalacion': return '#3b82f6'; // blue-500
    case 'falla': return '#ef4444'; // red-500
    case 'retiro': return '#f97316'; // orange-500
    case 'traslado': return '#a855f7'; // purple-500
    case 'upgrade': return '#22c55e'; // green-500
    case 'cambio_equipo': return '#eab308'; // yellow-500
    default: return '#64748b'; // slate-500
  }
};

export const getStatusColor = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'creada': return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200';
    case 'asignada': return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/50 dark:text-blue-200';
    case 'en_proceso': return 'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/50 dark:text-amber-200';
    case 'ejecutada': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/50 dark:text-green-200';
    case 'cancelada': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/50 dark:text-red-200';
    case 'reprogramada': return 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900/50 dark:text-purple-200';
    case 'reprogramacion_pendiente': return 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-900/50 dark:text-orange-200';
    default: return 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200';
  }
};

export const getStatusHex = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'creada': return '#64748b'; // slate-500
    case 'asignada': return '#3b82f6'; // blue-500
    case 'en_proceso': return '#f59e0b'; // amber-500
    case 'ejecutada': return '#22c55e'; // green-500
    case 'cancelada': return '#ef4444'; // red-500
    case 'reprogramada': return '#a855f7'; // purple-500
    case 'reprogramacion_pendiente': return '#f97316'; // orange-500
    default: return '#64748b'; // slate-500
  }
};
