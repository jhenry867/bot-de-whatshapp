// =======================================
// 🤖 BOT DE WHATSAPP ESTÉTICO Y COMPLETO
// =======================================

const { default: makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const QR = require('qrcode-terminal');
const fs = require('fs');
const path = require('path');

// =======================================
// 📂 CARGA DE COMANDOS DINÁMICOS
// =======================================
const commands = {};
const files = fs.readdirSync(path.join(__dirname, 'commands'));
for (const file of files) {
  const name = file.replace('.js', '');
  commands[name] = require(`./commands/${file}`);
}

// =======================================
// 🚀 FUNCIÓN PRINCIPAL
// =======================================
async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    browser: ['BotEstético','Chrome','1.0'],
  });

  // Guardar credenciales
  sock.ev.on('creds.update', saveCreds);

  // =======================================
  // 🔗 EVENTO DE CONEXIÓN
  // =======================================
  sock.ev.on('connection.update', async ({ qr, connection }) => {
    if (qr) QR.generate(qr, { small: true });
    if (connection === 'open') {
      console.log('✅ Bot conectado a WhatsApp');
      console.log('✨ Usa /menu en tu grupo para ver todas las funciones disponibles ✨');
    }
  });

  // =======================================
  // 💬 EVENTO DE MENSAJES
  // =======================================
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe) continue;

      const remoteJid = msg.key.remoteJid;
      if (!remoteJid.endsWith('@g.us')) continue; // Solo grupos

      const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
      if (!text.startsWith('/')) continue;

      const [cmd, ...args] = text.slice(1).split(/\s+/);

      // ===============================
      // 📊 OBTENER METADATOS DEL GRUPO
      // ===============================
      let meta;
      try {
        meta = await sock.groupMetadata(remoteJid);
      } catch (e) {
        console.error('⚠️ Error al obtener metadatos del grupo:', e);
        await sock.sendMessage(remoteJid, { text: '❌ No se pudo acceder al grupo. Intenta de nuevo.' });
        continue;
      }

      const admins = meta.participants.filter(p => p.admin).map(p => p.id);
      const senderId = msg.key.participant || msg.key.remoteJid;

      // ===============================
      // 🎯 EJECUCIÓN DE COMANDOS
      // ===============================
      if (commands[cmd]) {
        try {
          await commands[cmd](sock, remoteJid, msg, args, admins, senderId);
        } catch (e) {
          console.error('Error ejecutando comando:', e);
          await sock.sendMessage(remoteJid, { text: '⚠️ Error ejecutando comando.' });
        }
      } else {
        await sock.sendMessage(remoteJid, { text: '❓ Comando no reconocido.\n👉 Usa `/menu` para ver todas las opciones disponibles.' });
      }
    }
  });
}

// =======================================
// 🟢 INICIO DEL BOT
// =======================================
start();
