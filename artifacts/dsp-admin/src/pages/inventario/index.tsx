import { useListProducts, useListWarehouses, useListLowStockProducts } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Plus } from "lucide-react";

export default function Inventario() {
  const { data: products, isLoading: isLoadingProducts } = useListProducts();
  const { data: lowStock, isLoading: isLoadingLowStock } = useListLowStockProducts();
  
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventario General</h1>
          <p className="text-muted-foreground">Catálogo de productos y existencias</p>
        </div>
        <Button>
          <Plus className="h-4 w-4 mr-2" /> Nuevo Producto
        </Button>
      </div>

      {lowStock && lowStock.length > 0 && (
        <Card className="border-destructive/50 bg-destructive/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-destructive flex items-center gap-2 text-lg">
              <AlertTriangle className="h-5 w-5" /> Alertas de Stock Crítico
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {lowStock.map(alert => (
                <div key={`${alert.productId}-${alert.warehouseId}`} className="flex justify-between items-center text-sm p-2 bg-background rounded-md border border-destructive/20">
                  <div>
                    <span className="font-bold">{alert.productName}</span> en <span className="font-medium">{alert.warehouseName}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span>Stock: <span className="font-bold text-destructive">{alert.currentStock} {alert.unit}</span></span>
                    <span className="text-muted-foreground">Mínimo: {alert.minStock}</span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Unidad</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-right">Stock Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoadingProducts ? (
                <TableRow><TableCell colSpan={5} className="text-center py-8">Cargando productos...</TableCell></TableRow>
              ) : products?.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-medium">{product.code}</TableCell>
                  <TableCell>{product.name}</TableCell>
                  <TableCell>{product.unit}</TableCell>
                  <TableCell>
                    {product.isSerialTracked ? (
                      <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">Serializado</Badge>
                    ) : (
                      <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">Granel</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {product.totalStock || 0}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
