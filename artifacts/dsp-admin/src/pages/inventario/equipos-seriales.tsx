import { useListSerialUnits } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

export default function EquiposSeriales() {
  const { data: units, isLoading } = useListSerialUnits();

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'in_stock': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">En Bodega</Badge>;
      case 'assigned': return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Asignado a Prov.</Badge>;
      case 'installed': return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Instalado</Badge>;
      case 'returned': return <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">Devuelto</Badge>;
      case 'written_off': return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">De Baja</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Equipos Serializados</h1>
          <p className="text-muted-foreground">Trazabilidad de equipos ONT, IPTV, etc.</p>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número de Serie</TableHead>
                <TableHead>MAC Address</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Estado Actual</TableHead>
                <TableHead>Ingresado</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8">Cargando equipos...</TableCell></TableRow>
              ) : units?.map((unit) => (
                <TableRow key={unit.id}>
                  <TableCell className="font-mono font-medium text-sm">{unit.serialNumber}</TableCell>
                  <TableCell className="font-mono text-sm">{unit.macAddress || "-"}</TableCell>
                  <TableCell>{unit.productName}</TableCell>
                  <TableCell>{getStatusBadge(unit.status)}</TableCell>
                  <TableCell>{format(new Date(unit.createdAt), "dd/MM/yyyy")}</TableCell>
                </TableRow>
              ))}
              {units?.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No hay equipos registrados.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
