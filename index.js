const { Client, GatewayIntentBits, Events, Status, ActivityType } = require('discord.js');
const express = require('express');
const fs = require('fs');

// ===== 1. TOKEN取得 (RenderのEnvironment Variablesから) =====
const TOKEN = process.env.TOKEN;

if (!TOKEN) {
    console.error("❌ TOKENが設定されていません。RenderのEnvironment Variablesを確認してください。");
    process.exit(1);
}

// ===== 2. config読み込み (sticker_id用) =====
let config;
try {
    const data = fs.readFileSync('./config.json', 'utf8');
    config = JSON.parse(data);
} catch (err) {
    console.error("❌ config.jsonの読み込みに失敗しました:", err.message);
    process.exit(1);
}

// ===== 3. Discord Bot設定 =====
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

client.once(Events.ClientReady, (c) => {
    console.log(`✅ ログイン成功: ${c.user.tag}`);
    
    // ステータスを「適応中」に設定
    client.user.setPresence({
        activities: [{ name: '適応中', type: ActivityType.Playing }],
        status: Status.Online,
    });
});

// --- メッセージ受信イベント ---
client.on(Events.MessageCreate, async (message) => {
    // Bot自身のメッセージには反応しない
    if (message.author.bot) return;

    // 1. 【適応】が含まれる場合にステッカーを送信
    if (message.content.includes('適応')) {
        try {
            await message.channel.send({
                stickers: [config.sticker_id]
            });
        } catch (error) {
            console.error('⚠ ステッカー送信エラー:', error.message);
        }
    }

    // 2. 【🔥✨】が連続して含まれる場合にメンション付きで 👍 を送信
    // 単体の「🔥」や「✨」には反応しません
    const targetCombo = config.comboEmoji;//configから取得
    if (message.content.includes(targetCombo)) {
        try {
            // reply() を使うことで自動的に相手へのメンションがつきます
            await message.reply('<:jphayoike:1479413904193880181>');
        } catch (error) {
            console.error('⚠ 絵文字返信エラー:', error.message);
        }
    }
});

// ===== 4. Webサーバー (Renderのスリープ防止・ヘルスチェック用) =====
const app = express();
const PORT = process.env.PORT || 10000;

app.get('/', (req, res) => {
    res.send('Bot is running and healthy!');
});

// Renderのログで生存確認するためのエンドポイント
app.get('/health', (req, res) => {
    res.status(200).send('OK');
});

app.listen(PORT, () => {
    console.log(`📡 Webサーバーがポート ${PORT} で待機中です`);
});

// ===== 5. ログイン実行 =====
client.login(TOKEN).catch((err) => {
    if (err.message.includes('429')) {
        console.error("❌ 429 Too Many Requests: Discordから一時的にブロックされています。1時間ほど放置してください。");
    } else {
        console.error("❌ ログイン失敗:", err.message);
    }
    // 異常終了させてRenderの自動再起動に任せる（10秒待機）
    setTimeout(() => process.exit(1), 10000);
});