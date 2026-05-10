import { useListWriteOffs } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { format } from "date-fns";

export default function Bajas() {
  const { data: writeOffs, isLoading } = useListWriteOffs();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bajas de Material</h1>
          <p className="text-muted-foreground">Registro de mermas, pérdidas o material dañado</p>
        </div>
        <Button variant="destructive">
          <Plus className="h-4 w-4 mr-2" /> Registrar Baja
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Producto</TableHead>
                <TableHead>Bodega</TableHead>
                <TableHead>Cantidad</TableHead>
                <TableHead>Motivo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8">Cargando bajas...</TableCell></TableRow>
              ) : writeOffs?.map((writeOff) => (
                <TableRow key={writeOff.id}>
                  <TableCell>{format(new Date(writeOff.writeOffDate), "dd/MM/yyyy")}</TableCell>
                  <TableCell className="font-medium">{writeOff.productName}</TableCell>
                  <TableCell>{writeOff.warehouseName}</TableCell>
                  <TableCell className="font-bold text-destructive">{writeOff.quantity}</TableCell>
                  <TableCell>{writeOff.reason}</TableCell>
                </TableRow>
              ))}
              {writeOffs?.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No hay registros de bajas.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
