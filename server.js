const express = require("express");
const { default: makeWASocket, useMultiFileAuthState } = require("@whiskeysockets/baileys");
const QRCode = require("qrcode");

const app = express();
app.use(express.json());

let sock;
let qrCodeData = "";

async function startWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState("auth");

    sock = makeWASocket({
        auth: state,
        printQRInTerminal: true,
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
        const { qr, connection } = update;

        if (qr) {
            qrCodeData = await QRCode.toDataURL(qr);
            console.log("QR Code gerado!");
        }

        if (connection === "open") {
            console.log("WhatsApp conectado 🚀");
        }
    });
}

app.get("/", (req, res) => {
    if (qrCodeData) {
        res.send(`<h1>Escaneia o QR</h1><img src="${qrCodeData}" />`);
    } else {
        res.send("A iniciar WhatsApp...");
    }
});

app.post("/send", async (req, res) => {
    const { number, text } = req.body;

    if (!number || !text) {
        return res.status(400).json({ error: "Número e texto são obrigatórios" });
    }

    try {
        await sock.sendMessage(number + "@s.whatsapp.net", { text });
        res.json({ status: "Mensagem enviada 🚀" });
    } catch (err) {
        res.status(500).json({ error: "Erro ao enviar mensagem" });
    }
});

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
    console.log("Servidor rodando na porta " + PORT);
    startWhatsApp();
});
