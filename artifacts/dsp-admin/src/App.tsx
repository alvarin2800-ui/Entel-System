import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/lib/auth-context";
import { AppLayout } from "@/components/layout/app-layout";
import NotFound from "@/pages/not-found";

import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Reprogramaciones from "@/pages/reprogramaciones/index";
import Proveedores from "@/pages/proveedores/index";
import Kpis from "@/pages/kpis/index";
import Configuracion from "@/pages/configuracion/index";

import BoletasList from "@/pages/boletas/index";
import BoletaDetail from "@/pages/boletas/detail";

import Inventario from "@/pages/inventario/index";
import Compras from "@/pages/inventario/compras";
import Bajas from "@/pages/inventario/bajas";
import Asignaciones from "@/pages/inventario/asignaciones";
import EquiposSeriales from "@/pages/inventario/equipos-seriales";

const queryClient = new QueryClient();

function ProtectedRoute({ component: Component, ...rest }: any) {
  return (
    <Route {...rest}>
      <AppLayout>
        <Component />
      </AppLayout>
    </Route>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/">
        <Redirect to="/dashboard" />
      </Route>
      <ProtectedRoute path="/dashboard" component={Dashboard} />
      
      <ProtectedRoute path="/boletas" component={BoletasList} />
      <ProtectedRoute path="/boletas/:id" component={BoletaDetail} />

      <ProtectedRoute path="/inventario" component={Inventario} />
      <ProtectedRoute path="/inventario/compras" component={Compras} />
      <ProtectedRoute path="/inventario/bajas" component={Bajas} />
      <ProtectedRoute path="/inventario/asignaciones" component={Asignaciones} />
      <ProtectedRoute path="/inventario/equipos-seriales" component={EquiposSeriales} />

      <ProtectedRoute path="/proveedores" component={Proveedores} />
      <ProtectedRoute path="/reprogramaciones" component={Reprogramaciones} />
      <ProtectedRoute path="/kpis" component={Kpis} />
      <ProtectedRoute path="/configuracion" component={Configuracion} />

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
