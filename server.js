const express = require("express");
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const QRCode = require("qrcode");

const app = express();
app.use(express.json());

let sock;
let qrCodeData = "";

// 🔁 FUNÇÃO PRINCIPAL
async function startWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState("auth");

    sock = makeWASocket({
        auth: state
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
        const { connection, lastDisconnect, qr } = update;

        // 📲 GERAR QR
        if (qr) {
            qrCodeData = await QRCode.toDataURL(qr);
            console.log("✅ QR Code gerado!");
        }

        // ✅ CONECTADO
        if (connection === "open") {
            console.log("🚀 WhatsApp conectado!");
        }

        // ❌ DESCONECTADO → RECONEXÃO AUTOMÁTICA
        if (connection === "close") {
            const shouldReconnect =
                lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;

            console.log("❌ Conexão fechada. Reconectando...", shouldReconnect);

            if (shouldReconnect) {
                startWhatsApp();
            }
        }
    });
}

// 🌐 ROTA PRINCIPAL (MOSTRA QR)
app.get("/", (req, res) => {
    if (qrCodeData) {
        res.send(`
            <h2>Escaneia o QR Code</h2>
            <img src="${qrCodeData}" />
        `);
    } else {
        res.send("⏳ WhatsApp a iniciar... atualiza a página");
    }
});

// 📩 ENVIAR MENSAGEM
app.post("/send", async (req, res) => {
    const { number, text } = req.body;

    if (!number || !text) {
        return res.status(400).json({ error: "Número e texto são obrigatórios" });
    }

    try {
        await sock.sendMessage(number + "@s.whatsapp.net", { text });
        res.json({ status: "Mensagem enviada 🚀" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Erro ao enviar mensagem" });
    }
});

// 🚀 INICIAR SERVIDOR
const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
    console.log("Servidor rodando na porta " + PORT);
    startWhatsApp();
});
