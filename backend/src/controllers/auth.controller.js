import crypto from "crypto";
import { comparePassword, hashPassword } from "../lib/bcrypt.js";
import { generateToken } from "../lib/jwt.js";
import { sendConfirmationEmail } from "../lib/mailer.js";
import { prisma } from "../lib/prisma.js";

export const signup = async (req, res, next) => {
  try {
    const { name, email, password, telephone } = req.body;

    // Check if user exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return res.status(409).json({ error: "Cet email est déjà utilisé" });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
        telephone,
      },
      select: {
        id: true,
        name: true,
        email: true,
        telephone: true,
        role: true,
        createdAt: true,
      },
    });

    // Generate email confirmation token
    const confirmationToken = crypto.randomBytes(32).toString("hex");
    const confirmationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    await prisma.user.update({
      where: { id: user.id },
      data: { confirmationToken, confirmationTokenExpires },
    });

    // Send confirmation email (best-effort)
    try {
      await sendConfirmationEmail(user, confirmationToken);
    } catch (err) {
      console.error("Failed to send confirmation email:", err);
    }

    // Do NOT auto-login — require email confirmation
    res.status(201).json({
      message:
        "Inscription réussie. Vérifiez votre email pour confirmer votre compte.",
    });
  } catch (error) {
    next(error);
  }
};

export const signin = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Find user
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return res.status(401).json({ error: "Email ou mot de passe incorrect" });
    }

    // Verify password
    const isValidPassword = await comparePassword(password, user.password);

    if (!isValidPassword) {
      return res.status(401).json({ error: "Email ou mot de passe incorrect" });
    }

    // Check email confirmation
    if (!user.emailConfirmed) {
      return res.status(403).json({
        error:
          "Veuillez confirmer votre adresse email avant de vous connecter. Un email de confirmation vous a été envoyé.",
      });
    }

    // Generate token
    const token = generateToken(user.id);

    res.json({
      message: "Connexion réussie",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        telephone: user.telephone,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        telephone: true,
        role: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    res.json(user);
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      // Don't reveal if user exists for security
      return res.json({
        message:
          "Si cet email existe, un lien de réinitialisation a été envoyé",
      });
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    const resetTokenExpires = new Date(Date.now() + 1 * 60 * 60 * 1000); // 1h

    await prisma.user.update({
      where: { id: user.id },
      data: { resetToken, resetTokenExpires },
    });

    // Send reset email
    try {
      await (
        await import("../lib/mailer.js")
      ).sendResetPasswordEmail(user, resetToken);
    } catch (err) {
      console.error("Failed to send reset email:", err);
    }

    res.json({
      message: "Si cet email existe, un lien de réinitialisation a été envoyé",
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;

    const user = await prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpires: {
          gt: new Date(),
        },
      },
    });

    if (!user) {
      return res.status(400).json({ error: "Token invalide ou expiré" });
    }

    // Hash new password
    const hashedPassword = await hashPassword(password);

    // Update user
    await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetToken: null,
        resetTokenExpires: null,
      },
    });

    res.json({ message: "Votre mot de passe a été réinitialisé avec succès" });
  } catch (error) {
    next(error);
  }
};

export const confirmEmail = async (req, res, next) => {
  try {
    const token = req.query.token;
    const frontend = process.env.FRONTEND_URL || "http://localhost:3001";
    if (!token)
      return res.redirect(
        `${frontend}/auth?confirmed=0&error=${encodeURIComponent(
          "Token manquant"
        )}`
      );

    const user = await prisma.user.findFirst({
      where: { confirmationToken: token },
    });

    if (!user) {
      return res.redirect(
        `${frontend}/auth?confirmed=0&error=${encodeURIComponent(
          "Token invalide ou expiré"
        )}`
      );
    }

    if (
      user.confirmationTokenExpires &&
      user.confirmationTokenExpires < new Date()
    ) {
      return res.redirect(
        `${frontend}/auth?confirmed=0&error=${encodeURIComponent(
          "Token expiré"
        )}`
      );
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailConfirmed: true,
        confirmationToken: null,
        confirmationTokenExpires: null,
      },
    });

    // Redirect to frontend login page with a success flag
    return res.redirect(`${frontend}/auth?confirmed=1`);
  } catch (error) {
    next(error);
  }
};

export const resendConfirmation = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email manquant" });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user)
      return res.status(200).json({
        message: "Si l'email existe, un email de confirmation a été envoyé",
      });

    if (user.emailConfirmed) {
      return res
        .status(200)
        .json({ message: "Votre adresse email est déjà confirmée" });
    }

    // Generate new token
    const confirmationToken = crypto.randomBytes(32).toString("hex");
    const confirmationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

    await prisma.user.update({
      where: { id: user.id },
      data: { confirmationToken, confirmationTokenExpires },
    });

    try {
      await sendConfirmationEmail(user, confirmationToken);
    } catch (err) {
      console.error("Failed to send confirmation email:", err);
    }

    return res.status(200).json({
      message: "Si l'email existe, un email de confirmation a été envoyé",
    });
  } catch (error) {
    next(error);
  }
};
