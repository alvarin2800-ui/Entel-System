import { useGetInventoryKpis, useGetBoletasKpis } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function Kpis() {
  const [period, setPeriod] = useState<"weekly" | "monthly" | "quarterly" | "yearly">("monthly");
  
  const { data: invKpi, isLoading: isLoadingInv } = useGetInventoryKpis({ period });
  const { data: bolKpi, isLoading: isLoadingBol } = useGetBoletasKpis({ period });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Indicadores (KPIs)</h1>
        <Select value={period} onValueChange={(val: any) => setPeriod(val)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Periodo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="weekly">Semanal</SelectItem>
            <SelectItem value="monthly">Mensual</SelectItem>
            <SelectItem value="quarterly">Trimestral</SelectItem>
            <SelectItem value="yearly">Anual</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Tasa de Ejecución</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-primary">
              {isLoadingBol ? "..." : `${((bolKpi?.executionRate || 0) * 100).toFixed(1)}%`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Boletas ejecutadas / asignadas</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">SLA Promedio</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {isLoadingBol ? "..." : `${(bolKpi?.avgSlaHours || 0).toFixed(1)} hrs`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Tiempo asignación → ejecución</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Tasa Falla Temprana</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">
              {isLoadingBol ? "..." : `${((bolKpi?.earlyFailureRate || 0) * 100).toFixed(1)}%`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Fallas dentro de 30 días</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Eficiencia Material</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">
              {isLoadingInv ? "..." : `${((invKpi?.materialEfficiency || 0) * 100).toFixed(1)}%`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Uso declarado vs despachado</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Rendimiento por Proveedor</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              {isLoadingBol ? (
                <div className="flex h-full items-center justify-center">Cargando...</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bolKpi?.byProvider || []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="providerName" />
                    <YAxis tickFormatter={(val) => `${(val * 100).toFixed(0)}%`} />
                    <Tooltip 
                      formatter={(val: number) => [`${(val * 100).toFixed(1)}%`, 'Ejecución']}
                      contentStyle={{ borderRadius: '8px' }}
                    />
                    <Bar dataKey="executionRate" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
