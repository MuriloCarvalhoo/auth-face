import React, { useEffect, useRef, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import { FaceLandmarker, FilesetResolver, DrawingUtils } from '@mediapipe/tasks-vision';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, ScanFace, CheckCircle2, AlertCircle } from 'lucide-react';

interface FaceScannerProps {
  onCapture: (base64Image: string) => void;
  instructionText?: string;
  isProcessing?: boolean;
}

export function FaceScanner({ onCapture, instructionText = "Pisque os olhos para confirmar", isProcessing = false }: FaceScannerProps) {
  const webcamRef = useRef<Webcam>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [blinkDetected, setBlinkDetected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const requestRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);
  const blinkFramesRef = useRef<number>(0);

  // Load MediaPipe Model
  useEffect(() => {
    let isMounted = true;

    const loadModel = async () => {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        
        const landmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
          },
          outputFaceBlendshapes: true,
          runningMode: "VIDEO",
          numFaces: 1
        });

        if (isMounted) {
          landmarkerRef.current = landmarker;
          setIsModelLoaded(true);
        }
      } catch (err) {
        console.error("Failed to load FaceLandmarker", err);
        if (isMounted) setError("Erro ao carregar os modelos de IA. Verifique sua conexão.");
      }
    };

    loadModel();

    return () => {
      isMounted = false;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (landmarkerRef.current) landmarkerRef.current.close();
    };
  }, []);

  // Calculate Eye Aspect Ratio (EAR)
  const calculateEAR = (landmarks: any[], indices: number[]) => {
    const p1 = landmarks[indices[0]];
    const p2 = landmarks[indices[1]];
    const p3 = landmarks[indices[2]];
    const p4 = landmarks[indices[3]];
    const p5 = landmarks[indices[4]];
    const p6 = landmarks[indices[5]];

    const dist = (a: any, b: any) => Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));

    const vertical1 = dist(p2, p6);
    const vertical2 = dist(p3, p5);
    const horizontal = dist(p1, p4);

    return (vertical1 + vertical2) / (2.0 * horizontal);
  };

  const captureAndProceed = useCallback(() => {
    if (!webcamRef.current) return;
    const imageSrc = webcamRef.current.getScreenshot();
    if (imageSrc) {
      setBlinkDetected(true);
      // Slight delay to show success state before triggering parent
      setTimeout(() => onCapture(imageSrc), 600);
    }
  }, [onCapture]);

  // Detection Loop
  const detect = useCallback(() => {
    if (!webcamRef.current || !webcamRef.current.video || !landmarkerRef.current || blinkDetected || isProcessing) {
      if (!blinkDetected && !isProcessing) {
        requestRef.current = requestAnimationFrame(detect);
      }
      return;
    }

    const video = webcamRef.current.video;
    
    if (video.currentTime !== lastVideoTimeRef.current && video.readyState >= 2) {
      lastVideoTimeRef.current = video.currentTime;
      
      const results = landmarkerRef.current.detectForVideo(video, performance.now());
      
      if (results.faceLandmarks && results.faceLandmarks.length > 0) {
        setFaceDetected(true);
        const landmarks = results.faceLandmarks[0];
        
        // MediaPipe Eye Indices
        const leftEyeIndices = [33, 160, 158, 133, 153, 144];
        const rightEyeIndices = [362, 385, 387, 263, 373, 380];
        
        const leftEAR = calculateEAR(landmarks, leftEyeIndices);
        const rightEAR = calculateEAR(landmarks, rightEyeIndices);
        
        const avgEAR = (leftEAR + rightEAR) / 2.0;

        // Blink threshold
        if (avgEAR < 0.22) {
          blinkFramesRef.current += 1;
        } else {
          // If eyes were closed for at least 2 frames and now open -> Blink!
          if (blinkFramesRef.current >= 2) {
            captureAndProceed();
          }
          blinkFramesRef.current = 0;
        }
      } else {
        setFaceDetected(false);
        blinkFramesRef.current = 0;
      }
    }
    
    if (!blinkDetected && !isProcessing) {
      requestRef.current = requestAnimationFrame(detect);
    }
  }, [blinkDetected, isProcessing, captureAndProceed]);

  useEffect(() => {
    if (isModelLoaded) {
      requestRef.current = requestAnimationFrame(detect);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isModelLoaded, detect]);

  return (
    <div className="relative w-full max-w-md mx-auto aspect-[3/4] rounded-3xl overflow-hidden bg-black border-2 border-white/10 shadow-2xl">
      {error ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-destructive">
          <AlertCircle className="w-12 h-12 mb-4" />
          <p className="font-medium">{error}</p>
        </div>
      ) : (
        <>
          <Webcam
            ref={webcamRef}
            audio={false}
            screenshotFormat="image/jpeg"
            videoConstraints={{ facingMode: "user" }}
            className="absolute inset-0 w-full h-full object-cover"
            mirrored={true}
          />
          
          {/* Overlay UI */}
          <div className="absolute inset-0 z-10 pointer-events-none">
            {/* Dark vignette */}
            <div className="absolute inset-0 bg-black/40" style={{ maskImage: 'radial-gradient(circle at center, transparent 40%, black 100%)', WebkitMaskImage: 'radial-gradient(circle at center, transparent 40%, black 100%)' }} />
            
            {/* Guide Circle */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[70%] aspect-[3/4] max-h-[80%] rounded-[100%] border-4 transition-colors duration-500 flex items-center justify-center overflow-hidden">
                <div className={`absolute inset-0 border-[6px] rounded-[100%] ${faceDetected ? 'border-primary' : 'border-white/20'} ${blinkDetected ? 'border-green-500' : ''}`}></div>
                {/* Scanning line */}
                {faceDetected && !blinkDetected && !isProcessing && (
                  <div className="absolute left-0 right-0 h-32 scanner-line w-full opacity-50" />
                )}
            </div>

            {/* Status Text Overlay */}
            <div className="absolute bottom-8 left-0 right-0 flex justify-center px-4">
              <AnimatePresence mode="wait">
                {!isModelLoaded ? (
                  <motion.div 
                    key="loading"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    className="glass-panel px-6 py-3 rounded-full flex items-center gap-3 text-sm font-medium"
                  >
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    <span>Inicializando IA biométrica...</span>
                  </motion.div>
                ) : isProcessing ? (
                   <motion.div 
                    key="processing"
                    initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                    className="glass-panel px-6 py-3 rounded-full flex items-center gap-3 text-sm font-medium border-primary/50 text-primary animate-pulse-ring"
                  >
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processando biometria...</span>
                  </motion.div>
                ) : blinkDetected ? (
                  <motion.div 
                    key="success"
                    initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
                    className="glass-panel px-6 py-3 rounded-full flex items-center gap-3 text-sm font-medium bg-green-500/20 border-green-500/50 text-green-400"
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    <span>Biometria capturada!</span>
                  </motion.div>
                ) : faceDetected ? (
                  <motion.div 
                    key="instruction"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                    className="glass-panel px-6 py-3 rounded-full flex items-center gap-3 text-sm font-medium border-primary/50"
                  >
                    <ScanFace className="w-4 h-4 text-primary animate-pulse" />
                    <span className="text-white text-glow">{instructionText}</span>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="noface"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                    className="glass-panel px-6 py-3 rounded-full flex items-center gap-3 text-sm font-medium text-white/70"
                  >
                    <span>Posicione seu rosto no centro</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
