import { Link } from "wouter";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4 relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 blur-[100px] rounded-full pointer-events-none" />
      
      <div className="glass-panel max-w-md w-full p-8 text-center rounded-3xl relative z-10">
        <AlertCircle className="w-16 h-16 text-muted-foreground mx-auto mb-6" />
        <h1 className="text-4xl font-display font-bold mb-2">404</h1>
        <p className="text-muted-foreground mb-8">Página não encontrada no sistema.</p>
        <Button asChild className="w-full rounded-xl">
          <Link href="/">Voltar ao Início</Link>
        </Button>
      </div>
    </div>
  );
}
