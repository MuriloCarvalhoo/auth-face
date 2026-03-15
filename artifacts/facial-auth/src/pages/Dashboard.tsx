import React, { useEffect } from 'react';
import { useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { LogOut, Shield, User, Clock, Fingerprint } from 'lucide-react';
import { useGetCurrentUser } from '@workspace/api-client-react';
import { useAuthStore } from '@/store/auth-store';
import { Button } from '@/components/ui/button';

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { token, logout, isAuthenticated } = useAuthStore();

  // Redirect if not authenticated
  useEffect(() => {
    if (!isAuthenticated()) {
      setLocation('/login');
    }
  }, [isAuthenticated, setLocation]);

  const { data: user, isLoading, error } = useGetCurrentUser({
    request: {
      headers: {
        Authorization: `Bearer ${token}`
      }
    }
  });

  // Handle unauthorized/expired token
  useEffect(() => {
    if (error) {
      logout();
      setLocation('/login');
    }
  }, [error, logout, setLocation]);

  const handleLogout = () => {
    logout();
    setLocation('/');
  };

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const joinDate = new Date(user.createdAt).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <header className="flex justify-between items-center mb-12 glass-panel p-4 rounded-2xl">
          <div className="flex items-center gap-2 px-2">
            <Fingerprint className="w-6 h-6 text-primary" />
            <span className="font-display font-bold text-lg">BioAuth Dashboard</span>
          </div>
          <Button variant="ghost" className="text-muted-foreground hover:text-white" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Sair
          </Button>
        </header>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {/* Main Profile Card */}
          <div className="md:col-span-2 glass-panel p-8 rounded-3xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[80px] rounded-full" />
            
            <div className="flex items-start gap-6 relative z-10">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 border border-white/10 flex items-center justify-center flex-shrink-0 shadow-xl">
                <User className="w-10 h-10 text-primary" />
              </div>
              
              <div>
                <h1 className="text-3xl font-display font-bold mb-1">{user.name}</h1>
                <p className="text-muted-foreground flex items-center gap-2">
                  <Shield className="w-4 h-4 text-green-400" />
                  Conta Verificada via Biometria
                </p>
                
                <div className="mt-8 space-y-4">
                  <div>
                    <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1">ID da Conta</p>
                    <p className="text-sm font-mono text-white/80">{user.id}</p>
                  </div>
                  {user.email && (
                    <div>
                      <p className="text-xs font-mono text-muted-foreground uppercase tracking-wider mb-1">E-mail Cadastrado</p>
                      <p className="text-sm text-white/80">{user.email}</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Side Cards */}
          <div className="space-y-6">
            <div className="glass-panel p-6 rounded-3xl">
              <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center mb-4">
                <Clock className="w-5 h-5 text-accent" />
              </div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">Membro desde</h3>
              <p className="text-lg font-semibold">{joinDate}</p>
            </div>

            <div className="glass-panel p-6 rounded-3xl bg-gradient-to-br from-card to-primary/5 border-primary/20">
              <h3 className="font-display font-bold text-lg mb-2">Segurança Ativa</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Sua chave facial está protegendo esta conta contra acessos não autorizados.
              </p>
              <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-primary w-full shadow-[0_0_10px_rgba(0,255,255,0.5)]" />
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
