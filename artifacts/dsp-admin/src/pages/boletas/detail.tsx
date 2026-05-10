import { useParams } from "wouter";
import { useGetBoleta, useGetBoletaHistory, useGetBoletaUsage } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getStatusColor, getTipoTrabajoColor } from "@/lib/colors";
import { format } from "date-fns";
import { MapPin, User, Clock, FileText, Phone, Settings, Activity } from "lucide-react";

export default function BoletaDetail() {
  const params = useParams();
  const id = parseInt(params.id || "0");

  const { data: boleta, isLoading: isLoadingBoleta } = useGetBoleta(id, { query: { enabled: !!id } });
  const { data: history, isLoading: isLoadingHistory } = useGetBoletaHistory(id, { query: { enabled: !!id } });
  const { data: usage, isLoading: isLoadingUsage } = useGetBoletaUsage(id, { query: { enabled: !!id } });

  if (isLoadingBoleta) return <div className="p-8 text-center">Cargando detalle...</div>;
  if (!boleta) return <div className="p-8 text-center">Boleta no encontrada</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            {boleta.solicitud}
            <Badge className={getStatusColor(boleta.status)} variant="outline" data-testid="boleta-status">
              {boleta.status.replace('_', ' ').toUpperCase()}
            </Badge>
          </h1>
          <p className="text-muted-foreground mt-1">Creada el {format(new Date(boleta.createdAt), "dd/MM/yyyy HH:mm")}</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Actions depending on status */}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Información General</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><User className="h-4 w-4"/> Cliente</div>
              <div className="font-medium">{boleta.cliente}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><Phone className="h-4 w-4"/> Contacto</div>
              <div className="font-medium">{boleta.nroContacto}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><MapPin className="h-4 w-4"/> Ubicación</div>
              <div className="font-medium">{boleta.ubicacion}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><Settings className="h-4 w-4"/> Tipo Trabajo</div>
              <Badge className={getTipoTrabajoColor(boleta.tipoTrabajo)} variant="outline">{boleta.tipoTrabajo}</Badge>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><FileText className="h-4 w-4"/> Plan</div>
              <div className="font-medium">{boleta.codigoPlan} - {boleta.tipoPlan}</div>
            </div>
            <div>
              <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><Clock className="h-4 w-4"/> Días Transcurridos</div>
              <div className={`font-medium ${boleta.daysElapsed > 2 ? 'text-destructive font-bold' : ''}`}>{boleta.daysElapsed} días</div>
            </div>
            
            {boleta.providerName && (
              <div className="sm:col-span-2 mt-2 pt-4 border-t">
                <div className="text-sm font-medium text-muted-foreground mb-1 flex items-center gap-1"><User className="h-4 w-4"/> Proveedor Asignado</div>
                <div className="font-medium">{boleta.providerName}</div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4" /> Materiales Declarados</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoadingUsage ? (
                <div className="text-sm text-center">Cargando...</div>
              ) : usage && usage.items.length > 0 ? (
                <ul className="space-y-3">
                  {usage.items.map((item, idx) => (
                    <li key={idx} className="flex justify-between items-center text-sm border-b pb-2 last:border-0">
                      <span>Producto ID: {item.productId}</span>
                      <span className="font-bold">{item.quantityUsed}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-muted-foreground text-center py-4">No hay materiales declarados</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Historial de Eventos</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoadingHistory ? (
            <div className="text-center py-4">Cargando historial...</div>
          ) : history && history.length > 0 ? (
            <div className="space-y-6">
              {history.map((event, idx) => (
                <div key={event.id} className="relative pl-6 pb-6 last:pb-0">
                  {idx !== history.length - 1 && (
                    <div className="absolute left-[11px] top-6 bottom-0 w-px bg-border"></div>
                  )}
                  <div className="absolute left-0 top-1.5 h-[22px] w-[22px] rounded-full border-4 border-background bg-primary"></div>
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                    <div className="font-medium">{event.event.replace(/_/g, ' ').toUpperCase()}</div>
                    <div className="text-xs text-muted-foreground">{format(new Date(event.performedAt), "dd/MM/yyyy HH:mm")}</div>
                  </div>
                  <div className="text-sm mt-1">
                    <span className="text-muted-foreground">Por:</span> {event.performedBy} {event.performedByRole ? `(${event.performedByRole})` : ''}
                  </div>
                  {event.notes && (
                    <div className="text-sm mt-2 bg-muted p-2 rounded-md">{event.notes}</div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-4">No hay eventos registrados</div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
