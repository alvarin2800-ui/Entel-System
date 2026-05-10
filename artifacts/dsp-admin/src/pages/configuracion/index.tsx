import { useGetMessageTemplate, useUpdateMessageTemplate } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";

export default function Configuracion() {
  const { data: template, isLoading } = useGetMessageTemplate();
  const updateTemplate = useUpdateMessageTemplate();
  const [content, setContent] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    if (template?.template) {
      setContent(template.template);
    }
  }, [template]);

  const handleSave = () => {
    updateTemplate.mutate(
      { data: { template: content } },
      {
        onSuccess: () => {
          toast({ title: "Plantilla actualizada exitosamente" });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Error al actualizar plantilla" });
        }
      }
    );
  };

  const previewText = content
    .replace("{solicitud}", "BO-12345")
    .replace("{cliente}", "Juan Pérez")
    .replace("{tipoTrabajo}", "Instalación")
    .replace("{proveedorNombre}", "Proveedor Ejemplo SpA")
    .replace("{materialUsado}", "1x Router ONT, 20m Cable Fibra");

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold tracking-tight">Configuración</h1>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Plantilla de WhatsApp</CardTitle>
            <CardDescription>
              Configura el mensaje que se generará para notificar a los clientes por WhatsApp.
              Variables disponibles: {template?.variables.join(", ")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div>Cargando...</div>
            ) : (
              <>
                <Textarea 
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[200px]"
                />
                <Button onClick={handleSave} disabled={updateTemplate.isPending}>
                  {updateTemplate.isPending ? "Guardando..." : "Guardar Cambios"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Vista Previa</CardTitle>
            <CardDescription>Así se verá el mensaje con datos de ejemplo</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="bg-[#e5ddd5] p-4 rounded-lg">
              <div className="bg-white rounded-lg p-3 text-sm whitespace-pre-wrap relative shadow-sm border border-gray-200">
                {previewText}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Este mensaje se copiará al portapapeles cuando se use la función de notificar al cliente en el detalle de la boleta.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
