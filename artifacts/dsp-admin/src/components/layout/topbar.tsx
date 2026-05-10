import { useAuth } from "@/lib/auth-context";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { LogOut } from "lucide-react";
import { useLocation } from "wouter";

export function Topbar() {
  const { user } = useAuth();
  const logout = useLogout();
  const [, setLocation] = useLocation();

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        setLocation("/login");
      }
    });
  };

  return (
    <header className="h-14 border-b bg-card px-6 flex items-center justify-between shrink-0">
      <div className="font-medium text-sm text-muted-foreground">
        Centro de Operaciones
      </div>
      <div className="flex items-center gap-4">
        <div className="text-sm font-medium">
          {user?.username}
        </div>
        <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="btn-logout">
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
