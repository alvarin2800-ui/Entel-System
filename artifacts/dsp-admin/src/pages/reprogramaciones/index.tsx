import { useListPendingReschedules, useApproveReschedule } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function Reprogramaciones() {
  const { data: reschedules, isLoading, refetch } = useListPendingReschedules();
  const approveReschedule = useApproveReschedule();
  const { toast } = useToast();

  const handleAction = (boletaId: number, approved: boolean) => {
    approveReschedule.mutate(
      { id: boletaId, data: { approved } },
      {
        onSuccess: () => {
          toast({
            title: approved ? "Reprogramación aprobada" : "Reprogramación rechazada",
          });
          refetch();
        },
        onError: () => {
          toast({
            variant: "destructive",
            title: "Error",
            description: "No se pudo procesar la acción",
          });
        }
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Aprobación de Reprogramaciones</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Solicitudes Pendientes</CardTitle>
          <CardDescription>
            Trabajos que los proveedores no pudieron completar y solicitan cambio de fecha.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="py-8 text-center">Cargando...</div>
          ) : reschedules?.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              No hay reprogramaciones pendientes de aprobación.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Solicitud</TableHead>
                  <TableHead>Proveedor</TableHead>
                  <TableHead>Fecha Solicitada</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Fecha de Petición</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reschedules?.map((item) => (
                  <TableRow key={item.boletaId}>
                    <TableCell className="font-medium">{item.solicitud}</TableCell>
                    <TableCell>{item.providerName}</TableCell>
                    <TableCell>{format(new Date(item.requestedDate), "dd/MM/yyyy")}</TableCell>
                    <TableCell className="max-w-[300px] truncate" title={item.reason}>
                      {item.reason}
                    </TableCell>
                    <TableCell>{format(new Date(item.requestedAt), "dd/MM/yyyy HH:mm")}</TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive hover:bg-destructive hover:text-destructive-foreground"
                        onClick={() => handleAction(item.boletaId, false)}
                        disabled={approveReschedule.isPending}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Rechazar
                      </Button>
                      <Button
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                        onClick={() => handleAction(item.boletaId, true)}
                        disabled={approveReschedule.isPending}
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Aprobar
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
