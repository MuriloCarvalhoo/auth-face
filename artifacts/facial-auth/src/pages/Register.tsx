import React, { useState } from 'react';
import { useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { useRegisterUser } from '@workspace/api-client-react';
import { useAuthStore } from '@/store/auth-store';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FaceScanner } from '@/components/FaceScanner';

export default function Register() {
  const [, setLocation] = useLocation();
  const { setToken } = useAuthStore();
  const { toast } = useToast();
  
  const [step, setStep] = useState<1 | 2>(1);
  const [formData, setFormData] = useState({ name: '', email: '' });
  
  const registerMutation = useRegisterUser({
    mutation: {
      onSuccess: (data) => {
        setToken(data.token);
        toast({
          title: "Cadastro realizado!",
          description: "Bem-vindo ao BioAuth.",
        });
        setLocation('/dashboard');
      },
      onError: (error) => {
        toast({
          variant: "destructive",
          title: "Erro no cadastro",
          description: error.message || "Usuário já cadastrado ou erro interno.",
        });
        setStep(1); // Go back to let them try again or login
      }
    }
  });

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast({ title: "Aviso", description: "O nome é obrigatório.", variant: "destructive" });
      return;
    }
    setStep(2);
  };

  const handleFaceCapture = (base64Image: string) => {
    // base64Image comes as "data:image/jpeg;base64,..."
    // The OpenAPI spec expects imageBase64. Depending on backend, it might want the raw string or the full URI.
    // Usually sending the full Data URI is safer if the backend parses it, or we strip the prefix.
    // We will send the full string and assume the backend handles it.
    
    registerMutation.mutate({
      data: {
        name: formData.name,
        email: formData.email || undefined,
        imageBase64: base64Image
      }
    });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-primary/10 blur-[120px] rounded-full pointer-events-none" />
      
      <div className="w-full max-w-md relative z-10">
        <button 
          onClick={() => step === 2 ? setStep(1) : setLocation('/')}
          className="absolute -top-12 left-0 text-muted-foreground hover:text-white flex items-center gap-2 text-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </button>

        <motion.div 
          key={`step-${step}`}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="w-full"
        >
          {step === 1 ? (
            <div className="glass-panel p-8 rounded-3xl">
              <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center mb-6">
                <UserPlus className="w-6 h-6 text-primary" />
              </div>
              <h2 className="text-2xl font-display font-bold mb-2">Criar sua conta</h2>
              <p className="text-muted-foreground text-sm mb-8">
                Informe seus dados básicos antes de configurarmos sua chave biométrica facial.
              </p>

              <form onSubmit={handleNext} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/80">Nome Completo</label>
                  <Input 
                    placeholder="João Silva" 
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/80">E-mail (Opcional)</label>
                  <Input 
                    type="email" 
                    placeholder="joao@exemplo.com" 
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                  />
                  <p className="text-xs text-muted-foreground mt-1">Usado como fallback caso a câmera falhe.</p>
                </div>

                <Button type="submit" className="w-full mt-6 h-12 text-base">
                  Continuar para Biometria
                </Button>
              </form>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-display font-bold mb-2">Registro Facial</h2>
                <p className="text-muted-foreground text-sm">
                  Posicione seu rosto e pisque para confirmar sua identidade e criar sua chave única.
                </p>
              </div>

              <FaceScanner 
                onCapture={handleFaceCapture} 
                isProcessing={registerMutation.isPending}
                instructionText="Pisque para capturar"
              />
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
