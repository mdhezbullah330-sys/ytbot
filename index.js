const { Client, GatewayIntentBits, EmbedBuilder, ActivityType, SlashCommandBuilder, REST, Routes } = require('discord.js');
const Tesseract = require('tesseract.js');
const http = require('http');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers,
    ]
});

// Updated Configuration
const TOKEN = process.env.DISCORD_TOKEN;
const CHANNEL_ID = '1457007305194475631'; 
const ROLE_ID = '1459404882808144146';    
const YT_NAME = 'BENJA HEX';             
const OWNER_ID = '1337766817694744588';

// Whitelist Storage
let allowedServers = [];

// Register Slash Commands
const commands = [
    new SlashCommandBuilder()
        .setName('add_server')
        .setDescription('Whitelist a server to allow bot usage')
        .addStringOption(option => option.setName('server_id').setDescription('ID of the server').setRequired(true)),
    new SlashCommandBuilder()
        .setName('remove_server')
        .setDescription('Remove a server from the whitelist')
        .addStringOption(option => option.setName('server_id').setDescription('ID of the server').setRequired(true)),
    new SlashCommandBuilder()
        .setName('server_list')
        .setDescription('Show all whitelisted servers'),
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(TOKEN);

client.once('ready', async (c) => {
    console.log(`✨ System Online: ${c.user.tag}`);
    client.user.setActivity('YouTube Verification', { type: ActivityType.Watching });

    try {
        await rest.put(Routes.applicationCommands(c.user.id), { body: commands });
        console.log('✅ Slash Commands Registered');
    } catch (error) {
        console.error(error);
    }
});

// Slash Command Interaction Handler
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.user.id !== OWNER_ID) {
        return interaction.reply({ content: "❌ You are not the owner of this bot!", ephemeral: true });
    }

    const { commandName } = interaction;
    const sId = interaction.options.getString('server_id');

    if (commandName === 'add_server') {
        if (!allowedServers.includes(sId)) {
            allowedServers.push(sId);
            const addEmbed = new EmbedBuilder()
                .setColor('#00FF00')
                .setTitle('✅ Server Whitelisted')
                .setDescription(`Authorized Server ID: \`${sId}\``)
                .setFooter({ text: 'System Controlled by TALHA' });
            return interaction.reply({ embeds: [addEmbed] });
        }
        return interaction.reply("ℹ️ Already whitelisted.");
    }

    if (commandName === 'remove_server') {
        allowedServers = allowedServers.filter(id => id !== sId);
        return interaction.reply(`🗑️ Server ID \`${sId}\` removed.`);
    }

    if (commandName === 'server_list') {
        if (allowedServers.length === 0) return interaction.reply("📜 Whitelist is empty.");
        const listEmbed = new EmbedBuilder()
            .setColor('#3498db')
            .setTitle('📜 Whitelisted Servers')
            .setDescription(allowedServers.map(id => `• \`${id}\``).join('\n'));
        return interaction.reply({ embeds: [listEmbed] });
    }
});

client.on('messageCreate', async (message) => {
    if (message.author.bot || message.channel.id !== CHANNEL_ID) return;

    // Check if current server is whitelisted
    if (!allowedServers.includes(message.guild.id)) {
        const denyEmbed = new EmbedBuilder()
            .setColor('#FF0000')
            .setTitle('⛔ Access Denied')
            .setDescription('This server is not authorized to use this bot. Please contact the owner.')
            .setFooter({ text: 'Whitelisting Required | Developed by TALHA' });
        return message.reply({ embeds: [denyEmbed] });
    }

    if (message.attachments.size > 0) {
        const attachment = message.attachments.first();
        if (!attachment.contentType?.startsWith('image/')) return;

        const loadingEmbed = new EmbedBuilder()
            .setColor('#f1c40f')
            .setTitle('⏳ SCANNING PROOF...')
            .setDescription(`>>> Hey ${message.author}! 👋\nVerification for **${YT_NAME}** is in progress. Please wait! 🚀`)
            .setFooter({ text: 'Developed By Talha' })
            .setTimestamp();

        const waitMsg = await message.reply({ embeds: [loadingEmbed] });

        try {
            const { data: { text } } = await Tesseract.recognize(attachment.url, 'eng');
            const cleanText = text.toLowerCase();
            
            const isSubbed = cleanText.includes("subscribed") || cleanText.includes("subscribe");
            const isBenja = cleanText.includes("benja") || cleanText.includes("hex");

            if (isSubbed && isBenja) {
                const role = message.guild.roles.cache.get(ROLE_ID);
                if (role) {
                    try {
                        await message.member.roles.add(role);
                        
                        const successEmbed = new EmbedBuilder()
                            .setColor('#00FF7F')
                            .setTitle('🎊 VERIFICATION GRANTED! 🎊')
                            .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
                            .setDescription(`>>> ✨ **Verified Member:** ${message.author}\n🏆 **Status:** Verified Subscriber\n🎁 **Reward:** <@&${ROLE_ID}> Role Added!`)
                            .setFooter({ text: 'Developed By Talha' })
                            .setTimestamp();

                        await waitMsg.edit({ embeds: [successEmbed] });
                    } catch (err) {
                        const hierEmbed = new EmbedBuilder()
                            .setColor('#FF4500')
                            .setTitle('🛡️ ROLE PERMISSION ERROR')
                            .setDescription(`I verified your proof, but I cannot give the role!\n\n**FIX:** Move the **Bot Role** ABOVE the target role in Server Settings! 🛠️`)
                            .setFooter({ text: 'Developed By Talha' });
                        await waitMsg.edit({ embeds: [hierEmbed] });
                    }
                }
            } else {
                const failEmbed = new EmbedBuilder()
                    .setColor('#FF0000')
                    .setTitle('❌ VERIFICATION DENIED')
                    .setDescription(`Proof not found for **${YT_NAME}**. 🔍\n\nPlease send a clear screenshot of your subscription!`)
                    .setFooter({ text: 'Developed By Talha' })
                    .setTimestamp();
                await waitMsg.edit({ embeds: [failEmbed] });
            }
        } catch (error) {
            console.error(error);
            waitMsg.edit({ content: "🛑 **System Error:** Could not read image." });
        }
    }
});

process.on('unhandledRejection', (reason) => console.log('Bypassed Rejection:', reason));
process.on('uncaughtException', (err) => console.log('Bypassed Exception:', err));

client.login(TOKEN);

http.createServer((req, res) => {
    res.write("I'm alive!");
    res.end();
}).listen(8080);