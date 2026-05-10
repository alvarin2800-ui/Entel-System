import { useListAssignments } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Plus, Printer } from "lucide-react";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

export default function Asignaciones() {
  const { data: assignments, isLoading } = useListAssignments();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Asignaciones</h1>
          <p className="text-muted-foreground">Entrega de materiales a proveedores</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" /> Nueva Asignación
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Proveedor</TableHead>
                <TableHead>Bodega Origen</TableHead>
                <TableHead>Items</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8">Cargando asignaciones...</TableCell></TableRow>
              ) : assignments?.map((assignment) => (
                <TableRow key={assignment.id}>
                  <TableCell>{format(new Date(assignment.assignedAt), "dd/MM/yyyy HH:mm")}</TableCell>
                  <TableCell className="font-medium">{assignment.providerName}</TableCell>
                  <TableCell>{assignment.warehouseName}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{assignment.items.length} productos</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" title="Imprimir Acta">
                      <Printer className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {assignments?.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No hay asignaciones registradas.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
