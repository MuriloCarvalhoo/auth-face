import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { db } from "@workspace/db";
import { usersTable, magicLinksTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  RegisterUserBody,
  LoginUserBody,
  RequestMagicLinkBody,
  VerifyMagicLinkQueryParams,
} from "@workspace/api-zod";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const router: IRouter = Router();

const FACE_SERVICE_URL = process.env.FACE_SERVICE_URL || "http://localhost:5001";
const JWT_SECRET = process.env.JWT_SECRET || "facial-auth-secret-change-in-production";
const JWT_EXPIRES_IN = "7d";
const MAGIC_LINK_EXPIRES_MINUTES = 15;

function makeJwt(userId: string): string {
  return jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

async function callFaceService(path: string, body: object): Promise<Response | any> {
  const response = await fetch(`${FACE_SERVICE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  return response;
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers["authorization"];
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "unauthorized", message: "Missing or invalid token" });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as { sub: string };
    (req as any).userId = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "unauthorized", message: "Invalid or expired token" });
  }
}

router.post("/register", async (req: Request, res: Response) => {
  const parsed = RegisterUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { name, email, imageBase64 } = parsed.data;

  try {
    const allUsers = await db
      .select({ id: usersTable.id, faceEmbedding: usersTable.faceEmbedding })
      .from(usersTable);

    const storedEmbeddings = allUsers
      .filter((u) => u.faceEmbedding)
      .map((u) => ({
        id: u.id,
        embedding: JSON.parse(u.faceEmbedding!),
      }));

    const compareRes = await callFaceService("/compare", {
      imageBase64,
      embeddings: storedEmbeddings,
    });

    if (!compareRes.ok) {
      const err = await compareRes.json();
      if (err.error === "no_face") {
        res.status(400).json({ error: "no_face", message: "Nenhum rosto detectado na imagem. Posicione seu rosto na câmera." });
        return;
      }
      res.status(500).json({ error: "face_service_error", message: "Erro ao processar imagem facial" });
      return;
    }

    const compareData = await compareRes.json();
    if (compareData.match) {
      res.status(409).json({
        error: "duplicate_face",
        message: "Usuário já cadastrado. Este rosto já está registrado no sistema.",
      });
      return;
    }

    const embedRes = await callFaceService("/embed", { imageBase64 });
    if (!embedRes.ok) {
      const err = await embedRes.json();
      if (err.error === "no_face") {
        res.status(400).json({ error: "no_face", message: "Nenhum rosto detectado na imagem. Posicione seu rosto na câmera." });
        return;
      }
      res.status(500).json({ error: "face_service_error", message: "Erro ao processar imagem facial" });
      return;
    }

    const embedData = await embedRes.json();
    const faceEmbedding = JSON.stringify(embedData.embedding);

    if (email) {
      const existing = await db
        .select({ id: usersTable.id })
        .from(usersTable)
        .where(eq(usersTable.email, email));
      if (existing.length > 0) {
        res.status(409).json({
          error: "email_taken",
          message: "Este email já está cadastrado.",
        });
        return;
      }
    }

    const [user] = await db
      .insert(usersTable)
      .values({ name, email: email || null, faceEmbedding })
      .returning();

    const token = makeJwt(user.id);

    res.status(201).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "server_error", message: "Erro interno do servidor" });
  }
});

router.post("/login", async (req: Request, res: Response) => {
  const parsed = LoginUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { imageBase64 } = parsed.data;

  try {
    const allUsers = await db
      .select({ id: usersTable.id, faceEmbedding: usersTable.faceEmbedding })
      .from(usersTable);

    const storedEmbeddings = allUsers
      .filter((u) => u.faceEmbedding)
      .map((u) => ({
        id: u.id,
        embedding: JSON.parse(u.faceEmbedding!),
      }));

    if (storedEmbeddings.length === 0) {
      res.status(401).json({ error: "not_found", message: "Rosto não reconhecido. Faça seu cadastro primeiro." });
      return;
    }

    const compareRes = await callFaceService("/compare", {
      imageBase64,
      embeddings: storedEmbeddings,
    });

    if (!compareRes.ok) {
      const err = await compareRes.json();
      if (err.error === "no_face") {
        res.status(400).json({ error: "no_face", message: "Nenhum rosto detectado na imagem. Posicione seu rosto na câmera." });
        return;
      }
      res.status(500).json({ error: "face_service_error", message: "Erro ao processar imagem facial" });
      return;
    }

    const compareData = await compareRes.json();
    if (!compareData.match) {
      res.status(401).json({
        error: "face_not_recognized",
        message: "Rosto não reconhecido. Tente novamente ou use o link por email.",
      });
      return;
    }

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, compareData.match.id));

    if (!user) {
      res.status(401).json({ error: "not_found", message: "Usuário não encontrado." });
      return;
    }

    const token = makeJwt(user.id);

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "server_error", message: "Erro interno do servidor" });
  }
});

router.post("/magic-link", async (req: Request, res: Response) => {
  const parsed = RequestMagicLinkBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: parsed.error.message });
    return;
  }

  const { email } = parsed.data;

  try {
    const [user] = await db
      .select({ id: usersTable.id, name: usersTable.name })
      .from(usersTable)
      .where(eq(usersTable.email, email));

    if (!user) {
      res.status(404).json({ error: "not_found", message: "Email não encontrado. Faça seu cadastro primeiro." });
      return;
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + MAGIC_LINK_EXPIRES_MINUTES * 60 * 1000);

    await db.insert(magicLinksTable).values({
      userId: user.id,
      token,
      expiresAt,
    });

    console.log(`[MAGIC LINK] Token for ${email}: ${token}`);
    console.log(`[MAGIC LINK] Verify at: /api/auth/magic-link/verify?token=${token}`);

    res.json({
      message: `Link de acesso enviado para ${email}. Verifique sua caixa de entrada. (Em desenvolvimento, o link está no console do servidor)`,
    });
  } catch (err) {
    console.error("Magic link error:", err);
    res.status(500).json({ error: "server_error", message: "Erro interno do servidor" });
  }
});

router.get("/magic-link/verify", async (req: Request, res: Response) => {
  const parsed = VerifyMagicLinkQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "validation_error", message: "Token inválido" });
    return;
  }

  const { token } = parsed.data;

  try {
    const [link] = await db
      .select()
      .from(magicLinksTable)
      .where(eq(magicLinksTable.token, token));

    if (!link) {
      res.status(401).json({ error: "invalid_token", message: "Token inválido ou expirado." });
      return;
    }

    if (link.usedAt) {
      res.status(401).json({ error: "token_used", message: "Este link já foi utilizado." });
      return;
    }

    if (link.expiresAt < new Date()) {
      res.status(401).json({ error: "token_expired", message: "Este link expirou. Solicite um novo." });
      return;
    }

    await db
      .update(magicLinksTable)
      .set({ usedAt: new Date() })
      .where(eq(magicLinksTable.id, link.id));

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, link.userId));

    if (!user) {
      res.status(401).json({ error: "user_not_found", message: "Usuário não encontrado." });
      return;
    }

    const jwtToken = makeJwt(user.id);

    res.json({
      token: jwtToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Verify magic link error:", err);
    res.status(500).json({ error: "server_error", message: "Erro interno do servidor" });
  }
});

router.get("/me", requireAuth, async (req: Request, res: Response) => {
  const userId = (req as any).userId;

  try {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    if (!user) {
      res.status(401).json({ error: "not_found", message: "Usuário não encontrado." });
      return;
    }

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt.toISOString(),
    });
  } catch (err) {
    console.error("Get me error:", err);
    res.status(500).json({ error: "server_error", message: "Erro interno do servidor" });
  }
});

export default router;
