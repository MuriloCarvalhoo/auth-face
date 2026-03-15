import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Key, Mail } from 'lucide-react';
import { useLoginUser, useRequestMagicLink } from '@workspace/api-client-react';
import { useAuthStore } from '@/store/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FaceScanner } from '@/components/FaceScanner';

export default function Login() {
  const [, setLocation] = useLocation();
  const { setToken } = useAuthStore();
  const { toast } = useToast();
  
  const [view, setView] = useState<'scan' | 'magic-link'>('scan');
  const [email, setEmail] = useState('');

  const loginMutation = useLoginUser({
    mutation: {
      onSuccess: (data) => {
        setToken(data.token);
        toast({
          title: "Acesso liberado!",
          description: `Bem-vindo de volta, ${data.user.name}.`,
        });
        setLocation('/dashboard');
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: "Falha na autenticação",
          description: error.message || "Rosto não reconhecido. Tente novamente.",
        });
      }
    }
  });

  const magicLinkMutation = useRequestMagicLink({
    mutation: {
      onSuccess: () => {
        toast({
          title: "Link enviado!",
          description: "Verifique sua caixa de entrada para acessar a conta.",
        });
        setEmail('');
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: "Erro ao enviar link",
          description: error.message || "E-mail não encontrado.",
        });
      }
    }
  });

  const handleFaceCapture = (base64Image: string) => {
    loginMutation.mutate({
      data: { imageBase64: base64Image }
    });
  };

  const handleMagicLinkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    magicLinkMutation.mutate({ data: { email } });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-accent/10 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-md relative z-10">
        <button 
          onClick={() => setLocation('/')}
          className="absolute -top-12 left-0 text-muted-foreground hover:text-white flex items-center gap-2 text-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        <AnimatePresence mode="wait">
          {view === 'scan' ? (
            <motion.div 
              key="scan"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6"
            >
              <div className="text-center">
                <h2 className="text-2xl font-display font-bold mb-2">Autenticação Facial</h2>
                <p className="text-muted-foreground text-sm">
                  Posicione seu rosto e pisque para acessar sua conta instantaneamente.
                </p>
              </div>

              <FaceScanner 
                onCapture={handleFaceCapture} 
                isProcessing={loginMutation.isPending}
                instructionText="Pisque para entrar"
              />

              <div className="text-center mt-6">
                <button 
                  onClick={() => setView('magic-link')}
                  className="text-sm text-muted-foreground hover:text-primary underline-offset-4 hover:underline transition-colors"
                >
                  Problemas com a câmera? Acessar por e-mail
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.div 
              key="magic-link"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="glass-panel p-8 rounded-3xl"
            >
              <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center mb-6">
                <Key className="w-6 h-6 text-accent" />
              </div>
              <h2 className="text-2xl font-display font-bold mb-2">Acesso por Link</h2>
              <p className="text-muted-foreground text-sm mb-8">
                Enviaremos um link mágico para seu e-mail cadastrado. Clique no link para entrar sem senha.
              </p>

              <form onSubmit={handleMagicLinkSubmit} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/80">E-mail Cadastrado</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                    <Input 
                      type="email" 
                      placeholder="seu@email.com" 
                      className="pl-10"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <Button 
                  type="submit" 
                  className="w-full mt-6 h-12" 
                  disabled={magicLinkMutation.isPending}
                >
                  {magicLinkMutation.isPending ? "Enviando..." : "Enviar Link Mágico"}
                </Button>
              </form>
              
              <div className="text-center mt-6">
                <button 
                  onClick={() => setView('scan')}
                  className="text-sm text-muted-foreground hover:text-primary transition-colors"
                >
                  Voltar para biometria facial
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
