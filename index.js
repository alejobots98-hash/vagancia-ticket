const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  PermissionsBitField
} = require('discord.js');

require('dotenv').config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

// 📂 ID REAL DE TU CATEGORÍA DE TICKETS
const TICKET_CATEGORY_ID = '1396262155447435416';

// 📝 CANAL DE LOGS
const LOG_CHANNEL_ID = '1470178209982054431';

// 🆔 ROLES
const OWNER_ROLE_ID = '1396346935350267914';
const SELLER_ROLE_ID = '1397027687494844456';

// 🧠 MEMORIA TEMPORAL DE TICKETS
const tickets = new Map();

client.once('ready', () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
});

/* =========================
   COMANDO !panel
========================= */
client.on('messageCreate', async message => {
  if (message.author.bot) return;
  if (message.content !== '!panel') return;

  const menu = new StringSelectMenuBuilder()
    .setCustomId('ticket_menu')
    .setPlaceholder('¿Qué deseas hacer?')
    .addOptions([
      {
        label: 'Comprar',
        description: 'Click aquí para realizar una compra.',
        value: 'comprar',
        emoji: '🛒'
      },
      {
        label: 'Soporte',
        description: 'Click aquí para contactar a soporte.',
        value: 'soporte',
        emoji: '🛠️'
      },
      {
        label: 'Vacantes',
        description: 'Click aquí para solicitar vacante.',
        value: 'vacantes',
        emoji: '🧑‍💼'
      }
    ]);

  const row = new ActionRowBuilder().addComponents(menu);

  await message.channel.send({
    embeds: [
      new EmbedBuilder()
        .setTitle('VAGANCIA TICKET')
        .setDescription('Selecciona qué necesitas antes de abrir el ticket.')
        .setColor(0xff00ff)
    ],
    components: [row]
  });
});

/* =========================
   INTERACCIONES
========================= */
client.on('interactionCreate', async interaction => {

  /* SELECT MENU → CREA CANAL PRIVADO */
  if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_menu') {
    try {
      await interaction.deferReply({ ephemeral: true });

      const tipo = interaction.values[0];

      const titulo =
        tipo === 'comprar' ? 'Comprar' :
        tipo === 'soporte' ? 'Soporte' : 'Vacantes';

      const nombreCanal = `${titulo}-${interaction.user.username}`
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '');

      const canal = await interaction.guild.channels.create({
        name: nombreCanal,
        type: ChannelType.GuildText,
        parent: TICKET_CATEGORY_ID,
        permissionOverwrites: [
          {
            id: interaction.guild.roles.everyone,
            deny: [PermissionsBitField.Flags.ViewChannel]
          },
          {
            id: interaction.user.id,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory
            ]
          },
          {
            id: OWNER_ROLE_ID,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory
            ]
          },
          {
            id: SELLER_ROLE_ID,
            allow: [
              PermissionsBitField.Flags.ViewChannel,
              PermissionsBitField.Flags.SendMessages,
              PermissionsBitField.Flags.ReadMessageHistory
            ]
          }
        ]
      });

      // 🕒 GUARDAR DATOS DEL TICKET
      tickets.set(canal.id, {
        userId: interaction.user.id,
        username: interaction.user.tag,
        motivo: titulo,
        abierto: new Date()
      });

      const botones = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('cerrar_ticket')
          .setLabel('Cerrar ticket')
          .setStyle(ButtonStyle.Danger)
      );

      const embed = new EmbedBuilder()
        .setTitle(`VAGANCIA TICKET > ${titulo} - ${interaction.user.username}`)
        .setDescription(
          `Hola, <@${interaction.user.id}>\n\n` +
          `Un miembro del equipo te atenderá en breve.\n\n` +
          `**Motivo seleccionado:** ${titulo}`
        )
        .setColor(0xff00ff);

      await canal.send({
        content: `<@&${OWNER_ROLE_ID}> <@&${SELLER_ROLE_ID}>`,
        embeds: [embed],
        components: [botones]
      });

      await interaction.editReply({ content: `✅ Ticket creado correctamente: ${canal}` });

    } catch (error) {
      console.error('ERROR CREANDO TICKET:', error);
      await interaction.editReply({
        content: '❌ Error al crear el ticket. Verifica que el bot tenga **Administrar canales** y permisos en la categoría.'
      });
    }
  }

  /* BOTÓN CERRAR → LOG + BORRAR CANAL */
  if (interaction.isButton() && interaction.customId === 'cerrar_ticket') {

    const data = tickets.get(interaction.channel.id);
    const cerrado = new Date();

    // 📄 EMBED DE LOG
    const logEmbed = new EmbedBuilder()
      .setTitle('📁 Ticket Cerrado')
      .addFields(
        { name: 'Usuario', value: data ? `<@${data.userId}> (${data.username})` : 'Desconocido' },
        { name: 'Motivo', value: data?.motivo || 'Desconocido' },
        { name: 'Abierto', value: data ? `<t:${Math.floor(data.abierto.getTime() / 1000)}:F>` : 'N/A' },
        { name: 'Cerrado', value: `<t:${Math.floor(cerrado.getTime() / 1000)}:F>` }
      )
      .setColor(0xff0000);

    const logChannel = interaction.guild.channels.cache.get(LOG_CHANNEL_ID);
    if (logChannel) await logChannel.send({ embeds: [logEmbed] });

    await interaction.reply({ content: '🔒 Ticket cerrado. Eliminando en 3 segundos...', ephemeral: true });

    setTimeout(async () => {
      try {
        await interaction.channel.delete();
        tickets.delete(interaction.channel.id);
      } catch (e) {
        console.error('ERROR BORRANDO TICKET:', e);
      }
    }, 3000);
  }
});

client.login(process.env.TOKEN);