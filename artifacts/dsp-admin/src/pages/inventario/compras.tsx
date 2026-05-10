import { useListPurchases } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { format } from "date-fns";

export default function Compras() {
  const { data: purchases, isLoading } = useListPurchases();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Compras / Ingresos</h1>
          <p className="text-muted-foreground">Registro de ingresos de material a bodega</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" /> Registrar Compra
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
                <TableHead>Proveedor</TableHead>
                <TableHead>Factura</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Cargando compras...</TableCell></TableRow>
              ) : purchases?.map((purchase) => (
                <TableRow key={purchase.id}>
                  <TableCell>{format(new Date(purchase.purchaseDate), "dd/MM/yyyy")}</TableCell>
                  <TableCell className="font-medium">{purchase.productName}</TableCell>
                  <TableCell>{purchase.warehouseName}</TableCell>
                  <TableCell className="font-bold">{purchase.quantity}</TableCell>
                  <TableCell>{purchase.supplier || "-"}</TableCell>
                  <TableCell>{purchase.invoiceNumber || "-"}</TableCell>
                </TableRow>
              ))}
              {purchases?.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No hay registros de compras.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
