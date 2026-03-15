import React, { useEffect } from 'react';
import { useLocation } from 'wouter';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { useVerifyMagicLink } from '@workspace/api-client-react';
import { useAuthStore } from '@/store/auth-store';

export default function VerifyMagicLink() {
  const [location, setLocation] = useLocation();
  const { setToken } = useAuthStore();
  
  // Extract token from URL manually since wouter doesn't have built-in query param parsing in this simple setup
  const urlParams = new URLSearchParams(window.location.search);
  const token = urlParams.get('token');

  const { data, isLoading, error } = useVerifyMagicLink(
    { token: token || '' },
    { 
      query: { 
        enabled: !!token,
        retry: false 
      } 
    }
  );

  useEffect(() => {
    if (data && data.token) {
      setToken(data.token);
      // Wait a moment so user sees success, then redirect
      setTimeout(() => setLocation('/dashboard'), 1500);
    }
  }, [data, setToken, setLocation]);

  if (!token) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4">
        <AlertCircle className="w-12 h-12 text-destructive mb-4" />
        <h2 className="text-xl font-bold mb-2">Token ausente</h2>
        <p className="text-muted-foreground mb-6">Link inválido ou malformado.</p>
        <button onClick={() => setLocation('/')} className="text-primary hover:underline">Voltar ao início</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative">
      <div className="glass-panel p-8 rounded-3xl max-w-sm w-full text-center">
        {isLoading ? (
          <>
            <Loader2 className="w-12 h-12 text-primary animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-display font-bold mb-2">Verificando...</h2>
            <p className="text-muted-foreground text-sm">Validando seu link mágico de acesso seguro.</p>
          </>
        ) : error ? (
          <>
            <AlertCircle className="w-12 h-12 text-destructive mx-auto mb-4" />
            <h2 className="text-xl font-display font-bold mb-2 text-destructive">Link Expirado</h2>
            <p className="text-muted-foreground text-sm mb-6">O link pode ter expirado ou já foi utilizado.</p>
            <button onClick={() => setLocation('/login')} className="text-sm font-medium hover:text-primary transition-colors">Solicitar novo link</button>
          </>
        ) : (
          <>
            <CheckCircle2 className="w-12 h-12 text-green-400 mx-auto mb-4" />
            <h2 className="text-xl font-display font-bold mb-2">Acesso Autorizado</h2>
            <p className="text-muted-foreground text-sm">Redirecionando para o seu painel...</p>
          </>
        )}
      </div>
    </div>
  );
}
