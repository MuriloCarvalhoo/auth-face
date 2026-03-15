import React from 'react';
import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { ScanFace, ShieldCheck, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function Landing() {
  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-primary/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-accent/20 blur-[120px] rounded-full pointer-events-none" />

      <header className="w-full px-6 py-6 flex justify-between items-center z-10 relative">
        <div className="flex items-center gap-2">
          <ScanFace className="w-8 h-8 text-primary" />
          <span className="text-xl font-display font-bold tracking-wider">BioAuth<span className="text-primary">.</span></span>
        </div>
        <div className="flex gap-4">
          <Link href="/login" className="text-sm font-medium hover:text-primary transition-colors py-2">Entrar</Link>
          <Button asChild variant="outline" className="hidden sm:inline-flex rounded-full">
            <Link href="/register">Criar Conta</Link>
          </Button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 z-10 relative text-center pt-10 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-3xl"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 mb-8">
            <ShieldCheck className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-white/80">Segurança de Próxima Geração</span>
          </div>
          
          <h1 className="text-5xl md:text-7xl font-display font-bold leading-tight mb-6">
            Acesso <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">sem senhas</span>.<br />
            Apenas você.
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
            Abandone senhas vulneráveis. Utilize o poder da inteligência artificial e biometria facial para acessar sua conta em milissegundos com detecção de vivacidade.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <Button asChild size="lg" className="w-full sm:w-auto rounded-full font-semibold">
              <Link href="/register">
                Começar Agora
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="w-full sm:w-auto rounded-full group">
              <Link href="/login">
                Já tenho conta
                <Zap className="w-4 h-4 ml-2 group-hover:text-primary transition-colors" />
              </Link>
            </Button>
          </div>
        </motion.div>

        {/* Feature Grid */}
        <motion.div 
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-24 max-w-5xl w-full"
        >
          {[
            { title: "Detecção de Vivacidade", desc: "IA avançada que detecta piscadas para evitar fraudes com fotos estáticas." },
            { title: "Privacidade Zero-Photo", desc: "Não salvamos suas fotos. Apenas vetores matemáticos criptografados." },
            { title: "Velocidade Extrema", desc: "Reconhecimento e login concluídos em menos de 500 milissegundos." }
          ].map((feature, i) => (
            <div key={i} className="glass-panel p-6 rounded-2xl text-left hover:-translate-y-1 transition-transform duration-300">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                <ShieldCheck className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold text-lg mb-2">{feature.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{feature.desc}</p>
            </div>
          ))}
        </motion.div>
      </main>
    </div>
  );
}
