import React, { useState } from "react";
import { useListBoletas, useGetBoletasMap, useListProviders, useAssignBoletas, useUploadBoletasCsv } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Map, List, Upload, UserPlus } from "lucide-react";
import { Link } from "wouter";
import { getStatusColor, getTipoTrabajoColor, getStatusHex, getTipoTrabajoHex } from "@/lib/colors";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// Fix leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const createColoredIcon = (color: string) => {
  return L.divIcon({
    className: "custom-leaflet-marker",
    html: `<div style="background-color: ${color}; width: 24px; height: 24px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
};

export default function BoletasList() {
  const [view, setView] = useState<"list" | "map">("list");
  const [selectedBoletas, setSelectedBoletas] = useState<number[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const { toast } = useToast();

  const { data: boletasData, isLoading: isLoadingList, refetch } = useListBoletas();
  const { data: mapData, isLoading: isLoadingMap } = useGetBoletasMap();
  const { data: providers } = useListProviders({ active: true });
  
  const assignMutation = useAssignBoletas();
  const uploadMutation = useUploadBoletasCsv();

  const handleAssign = () => {
    if (!selectedProvider || selectedBoletas.length === 0) return;
    
    assignMutation.mutate(
      { data: { boletaIds: selectedBoletas, providerId: parseInt(selectedProvider) } },
      {
        onSuccess: () => {
          toast({ title: "Boletas asignadas exitosamente" });
          setSelectedBoletas([]);
          refetch();
        },
        onError: () => {
          toast({ variant: "destructive", title: "Error al asignar boletas" });
        }
      }
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const csvContent = event.target?.result as string;
      uploadMutation.mutate(
        { data: { csvContent } },
        {
          onSuccess: (result) => {
            toast({ 
              title: "Archivo procesado", 
              description: `${result.inserted} nuevas, ${result.duplicates} duplicadas, ${result.errors} errores.` 
            });
            refetch();
          },
          onError: () => {
            toast({ variant: "destructive", title: "Error al subir archivo" });
          }
        }
      );
    };
    reader.readAsText(file);
  };

  const toggleSelection = (id: number) => {
    setSelectedBoletas(prev => 
      prev.includes(id) ? prev.filter(bId => bId !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      <div className="flex justify-between items-center shrink-0">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Boletas de Trabajo</h1>
          <p className="text-muted-foreground">Gestión y asignación de órdenes de trabajo en terreno</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-muted p-1 rounded-md">
            <Button 
              variant={view === "list" ? "secondary" : "ghost"} 
              size="sm" 
              onClick={() => setView("list")}
            >
              <List className="h-4 w-4 mr-2" /> Lista
            </Button>
            <Button 
              variant={view === "map" ? "secondary" : "ghost"} 
              size="sm" 
              onClick={() => setView("map")}
            >
              <Map className="h-4 w-4 mr-2" /> Mapa
            </Button>
          </div>
          
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Upload className="h-4 w-4 mr-2" /> Subir CSV
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Importar Boletas (CSV)</DialogTitle>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <Input type="file" accept=".csv" onChange={handleFileUpload} />
                <p className="text-sm text-muted-foreground">
                  El archivo debe contener las columnas: solicitud, cliente, vendedor, ubicacion, lat, lng, nroContacto, nap, codigoPlan, tipoPlan, tipoTrabajo, olt, cantidadStb.
                </p>
                {uploadMutation.isPending && <div>Procesando archivo...</div>}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {selectedBoletas.length > 0 && (
        <Card className="shrink-0 bg-primary/5 border-primary/20">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="font-medium text-primary">
              {selectedBoletas.length} boletas seleccionadas
            </div>
            <div className="flex items-center gap-2">
              <Select value={selectedProvider} onValueChange={setSelectedProvider}>
                <SelectTrigger className="w-[250px] bg-background">
                  <SelectValue placeholder="Seleccionar proveedor..." />
                </SelectTrigger>
                <SelectContent>
                  {providers?.map(p => (
                    <SelectItem key={p.id} value={p.id.toString()}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleAssign} disabled={!selectedProvider || assignMutation.isPending}>
                <UserPlus className="h-4 w-4 mr-2" /> Asignar
              </Button>
              <Button variant="ghost" onClick={() => setSelectedBoletas([])}>Cancelar</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="flex-1 overflow-hidden flex flex-col">
        {view === "list" ? (
          <div className="overflow-auto flex-1 p-0">
            <Table>
              <TableHeader className="sticky top-0 bg-background z-10">
                <TableRow>
                  <TableHead className="w-[50px]"></TableHead>
                  <TableHead>Solicitud</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead>Tipo Trabajo</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Días</TableHead>
                  <TableHead>Proveedor</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoadingList ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8">Cargando boletas...</TableCell></TableRow>
                ) : boletasData?.data.map((boleta) => (
                  <TableRow key={boleta.id} className={selectedBoletas.includes(boleta.id) ? "bg-muted/50" : ""}>
                    <TableCell>
                      <input 
                        type="checkbox" 
                        checked={selectedBoletas.includes(boleta.id)}
                        onChange={() => toggleSelection(boleta.id)}
                        className="rounded border-gray-300"
                      />
                    </TableCell>
                    <TableCell className="font-medium">{boleta.solicitud}</TableCell>
                    <TableCell>{boleta.cliente}</TableCell>
                    <TableCell>
                      <Badge className={getTipoTrabajoColor(boleta.tipoTrabajo)} variant="outline">
                        {boleta.tipoTrabajo}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(boleta.status)} variant="outline">
                        {boleta.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className={boleta.daysElapsed > 2 ? "text-destructive font-bold" : ""}>
                        {boleta.daysElapsed}
                      </span>
                    </TableCell>
                    <TableCell>{boleta.providerName || "-"}</TableCell>
                    <TableCell className="text-right">
                      <Link href={`/boletas/${boleta.id}`} className="text-primary hover:underline text-sm font-medium">
                        Ver detalle
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="flex-1 w-full h-[600px] z-0">
            {!isLoadingMap && mapData && (
              <MapContainer 
                center={mapData.length > 0 ? [mapData[0].lat, mapData[0].lng] : [-33.4489, -70.6693]} 
                zoom={12} 
                style={{ height: "100%", width: "100%", zIndex: 1 }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {mapData.map(point => (
                  <Marker 
                    key={point.id} 
                    position={[point.lat, point.lng]}
                    icon={createColoredIcon(getTipoTrabajoHex(point.tipoTrabajo))}
                    eventHandlers={{
                      click: (e) => {
                        if (e.originalEvent.shiftKey) {
                          toggleSelection(point.id);
                        }
                      }
                    }}
                  >
                    <Popup>
                      <div className="p-1">
                        <div className="font-bold mb-1">{point.solicitud}</div>
                        <div className="text-sm mb-1">{point.cliente}</div>
                        <div className="flex items-center gap-2 mt-2 mb-2">
                          <Badge className={getTipoTrabajoColor(point.tipoTrabajo)} variant="outline" style={{ fontSize: '10px', padding: '0 4px' }}>
                            {point.tipoTrabajo}
                          </Badge>
                          <Badge className={getStatusColor(point.status)} variant="outline" style={{ fontSize: '10px', padding: '0 4px' }}>
                            {point.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="text-xs text-gray-500 mb-2">Días transcurridos: <span className="font-bold text-black">{point.daysElapsed}</span></div>
                        <Link href={`/boletas/${point.id}`}>
                          <Button size="sm" className="w-full text-xs h-7">Ver detalle</Button>
                        </Link>
                      </div>
                    </Popup>
                  </Marker>
                ))}
              </MapContainer>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
