import { randomUUID } from 'node:crypto';
import config from '../../settings.js';

function formatUptime(totalSeconds) {
  const total = Math.floor(totalSeconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return parts.join(' ');
}

function buildRich({ latency, uptime, memory, stamp, isGroup }) {
  const title = `${config.botName} • Ping`;
  const intro = `🏓 *Pong!* Bot aktif dan merespons dalam *${latency} ms*.`;
  const tip = `Gunakan ${config.mainPrefix}menu untuk melihat semua fitur.`;

  const tableRows = [
    ['Metrik', 'Nilai'],
    ['Latency', `${latency} ms`],
    ['Uptime', uptime],
    ['Memory', memory],
    ['Platform', `${process.platform} ${process.arch}`],
    ['Node.js', process.version],
    ['Mode', config.mode],
    ['Chat', isGroup ? 'Grup' : 'Pribadi'],
    ['Waktu', stamp],
  ];

  const normalized = tableRows.map((cells, index) => ({
    cells,
    is_header: index === 0,
  }));

  const sections = [
    {
      view_model: {
        primitive: { text: intro, __typename: 'GenAIMarkdownTextUXPrimitive' },
        __typename: 'GenAISingleLayoutViewModel',
      },
    },
    {
      view_model: {
        primitive: {
          rows: normalized.map((row) => ({
            is_header: row.is_header,
            cells: row.cells,
          })),
          __typename: 'GenATableUXPrimitive',
        },
        __typename: 'GenAISingleLayoutViewModel',
      },
    },
    {
      view_model: {
        primitive: { text: tip, __typename: 'GenAIMarkdownTextUXPrimitive' },
        __typename: 'GenAISingleLayoutViewModel',
      },
    },
  ];

  const submessages = [
    { messageType: 2, messageText: intro },
    {
      messageType: 4,
      tableMetadata: {
        title: 'Status',
        rows: normalized.map((row) => ({
          items: row.cells,
          ...(row.is_header ? { isHeading: true } : {}),
        })),
      },
    },
    { messageType: 2, messageText: tip },
  ];

  return {
    messageContextInfo: {
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
      botMetadata: {
        messageDisclaimerText: title,
        richResponseSourcesMetadata: { sources: [] },
      },
    },
    botForwardedMessage: {
      message: {
        richResponseMessage: {
          messageType: 1,
          submessages,
          unifiedResponse: {
            data: Buffer.from(
              JSON.stringify({ response_id: randomUUID(), sections }),
            ).toString('base64'),
          },
          contextInfo: {
            forwardingScore: 1,
            isForwarded: true,
            forwardedAiBotMessageInfo: { botJid: '0@bot' },
            forwardOrigin: 4,
          },
        },
      },
    },
  };
}

export default {
  name: 'ping',
  aliases: ['p'],
  description: 'Cek bot aktif (rich message)',
  run: async ({ client, chat, event, reply, isGroup }) => {
    const started = Date.now();
    await client.message
      .send(chat, { type: 'reaction', emoji: '🏓', target: event })
      .catch(() => {});
    const latency = Math.max(1, Date.now() - started);

    const uptime = formatUptime(process.uptime());
    const memory = `${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)} MB`;
    const stamp = new Date().toLocaleString('id-ID', { hour12: false });

    try {
      await client.message.send(
        chat,
        buildRich({ latency, uptime, memory, stamp, isGroup }),
      );
    } catch {
      await reply(
        `🏓 *Pong!*\n\n` +
          `• Latency : ${latency} ms\n` +
          `• Uptime  : ${uptime}\n` +
          `• Memory  : ${memory}\n` +
          `• Mode    : ${config.mode}\n` +
          `• Waktu   : ${stamp}`,
      ).catch(() => {});
    } finally {
      client.message
        .send(chat, { type: 'reaction', emoji: '', target: event })
        .catch(() => {});
    }
  },
};
