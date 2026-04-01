import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import nodemailer from "nodemailer";
import twilio from "twilio";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- Alert Endpoints ---

  // Email Alert (SMTP)
  app.post("/api/alerts/email", async (req, res) => {
    const { to, subject, message } = req.body;
    
    // Check for SMTP credentials
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const host = process.env.SMTP_HOST || "smtp.gmail.com";

    if (!user || !pass) {
      return res.status(500).json({ error: "SMTP credentials not configured" });
    }

    try {
      const transporter = nodemailer.createTransport({
        host,
        port: 587,
        secure: false,
        auth: { user, pass },
      });

      await transporter.sendMail({
        from: `"DisasterGuard AI" <${user}>`,
        to,
        subject,
        text: message,
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("Email Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // SMS Alert (Twilio)
  app.post("/api/alerts/sms", async (req, res) => {
    const { to, message } = req.body;
    
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_PHONE_NUMBER;

    if (!accountSid || !authToken || !from) {
      return res.status(500).json({ error: "Twilio credentials not configured" });
    }

    try {
      const client = twilio(accountSid, authToken);
      await client.messages.create({
        body: message,
        from,
        to,
      });

      res.json({ success: true });
    } catch (error: any) {
      console.error("SMS Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // --- Vite Middleware ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
