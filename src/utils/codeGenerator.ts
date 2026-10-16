import { BotConfig } from '../types/bot';

export function generateGrammyCode(bot: BotConfig): string {
  const token = bot.token ? `"${bot.token}"` : 'process.env.BOT_TOKEN || ""';

  const commandsCode = bot.commands
    .map((cmd) => {
      const cleanCmd = cmd.command.replace(/^\//, '');

      if (cmd.isAiHandler) {
        return `// Command: ${cmd.command} (AI-powered)
bot.command("${cleanCmd}", async (ctx) => {
  await ctx.replyWithChatAction("typing");
  // Instruction: ${cmd.aiPrompt || 'AI response'}
  const userText = ctx.message?.text?.replace(/^\\/${cleanCmd}\\s*/, "") || "Привет!";
  
  // Example using Gemini or direct reply
  await ctx.reply("${cmd.replyText.replace(/"/g, '\\"')}\\n\\n" + "✨ <i>Обрабатываю запрос...</i>", { parse_mode: "HTML" });
});`;
      }

      if (cmd.keyboardType === 'inline' && cmd.inlineButtons?.length) {
        const rows = cmd.inlineButtons
          .map((row) => {
            const btns = row
              .map((b) => {
                if (b.url) {
                  return `InlineKeyboard.url("${b.text}", "${b.url}")`;
                }
                return `InlineKeyboard.text("${b.text}", "${b.callback_data || b.text}")`;
              })
              .join(', ');
            return `  keyboard.row(${btns});`;
          })
          .join('\n');

        return `// Command: ${cmd.command}
bot.command("${cleanCmd}", async (ctx) => {
  const keyboard = new InlineKeyboard();
${rows}
  await ctx.reply("${cmd.replyText.replace(/"/g, '\\"').replace(/\n/g, '\\n')}", {
    reply_markup: keyboard,
    parse_mode: "HTML",
  });
});`;
      }

      if (cmd.keyboardType === 'reply' && cmd.replyButtons?.length) {
        const rows = cmd.replyButtons
          .map((row) => {
            const btns = row.map((b) => `Keyboard.text("${b.text}")`).join(', ');
            return `  keyboard.row(${btns});`;
          })
          .join('\n');

        return `// Command: ${cmd.command}
bot.command("${cleanCmd}", async (ctx) => {
  const keyboard = new Keyboard();
${rows}
  keyboard.resized();
  await ctx.reply("${cmd.replyText.replace(/"/g, '\\"').replace(/\n/g, '\\n')}", {
    reply_markup: keyboard,
    parse_mode: "HTML",
  });
});`;
      }

      return `// Command: ${cmd.command}
bot.command("${cleanCmd}", async (ctx) => {
  await ctx.reply("${cmd.replyText.replace(/"/g, '\\"').replace(/\n/g, '\\n')}", {
    parse_mode: "HTML",
  });
});`;
    })
    .join('\n\n');

  return `import { Bot, InlineKeyboard, Keyboard } from "grammy";
import dotenv from "dotenv";

dotenv.config();

// Initialize bot with token
const bot = new Bot(${token});

console.log("Starting Telegram Bot: ${bot.name} (@${bot.username})...");

${commandsCode}

// Handle callback queries from inline buttons
bot.on("callback_query:data", async (ctx) => {
  const data = ctx.callbackQuery.data;
  console.log("Received callback:", data);
  await ctx.answerCallbackQuery({ text: \`Выбрано: \${data}\` });
  await ctx.reply(\`✅ Вы выбрали: <b>\${data}</b>\`, { parse_mode: "HTML" });
});

// Handle text messages
bot.on("message:text", async (ctx) => {
  const text = ctx.message.text;
  console.log("Message from", ctx.from.username || ctx.from.id, ":", text);
  await ctx.reply(\`Вы написали: "\${text}". Используйте /help для списка команд.\`);
});

// Start long-polling
bot.start();
console.log("🚀 Bot is running!");
`;
}

export function generatePythonAiogramCode(bot: BotConfig): string {
  const token = bot.token ? `"${bot.token}"` : 'os.getenv("BOT_TOKEN", "")';

  const commandsCode = bot.commands
    .map((cmd) => {
      const cleanCmd = cmd.command.replace(/^\//, '');

      if (cmd.keyboardType === 'inline' && cmd.inlineButtons?.length) {
        const rows = cmd.inlineButtons
          .map((row) => {
            const btns = row
              .map((b) => {
                if (b.url) {
                  return `InlineKeyboardButton(text="${b.text}", url="${b.url}")`;
                }
                return `InlineKeyboardButton(text="${b.text}", callback_data="${b.callback_data || b.text}")`;
              })
              .join(', ');
            return `        [${btns}],`;
          })
          .join('\n');

        return `@dp.message(Command("${cleanCmd}"))
async def cmd_${cleanCmd.replace(/[^a-zA-Z0-9_]/g, '_')}(message: types.Message):
    kb = InlineKeyboardMarkup(inline_keyboard=[
${rows}
    ])
    await message.answer(
        """${cmd.replyText.replace(/"/g, '\\"')}""",
        reply_markup=kb,
        parse_mode=ParseMode.HTML
    )`;
      }

      return `@dp.message(Command("${cleanCmd}"))
async def cmd_${cleanCmd.replace(/[^a-zA-Z0-9_]/g, '_')}(message: types.Message):
    await message.answer(
        """${cmd.replyText.replace(/"/g, '\\"')}""",
        parse_mode=ParseMode.HTML
    )`;
    })
    .join('\n\n');

  return `import asyncio
import logging
import os
from dotenv import load_dotenv
from aiogram import Bot, Dispatcher, types
from aiogram.filters import Command
from aiogram.enums import ParseMode
from aiogram.types import InlineKeyboardMarkup, InlineKeyboardButton

load_dotenv()

logging.basicConfig(level=logging.INFO)

TOKEN = ${token}
bot = Bot(token=TOKEN)
dp = Dispatcher()

${commandsCode}

@dp.callback_query()
async def handle_callbacks(callback: types.CallbackQuery):
    await callback.answer(f"Выбрано: {callback.data}")
    await callback.message.answer(f"✅ Вы нажали: <b>{callback.data}</b>", parse_mode=ParseMode.HTML)

@dp.message()
async def echo_handler(message: types.Message):
    await message.answer(f"Вы написали: {message.text}. Используйте /start для меню.")

async def main():
    print("🚀 Starting bot ${bot.name} (@${bot.username})...")
    await dp.start_polling(bot)

if __name__ == "__main__":
    asyncio.run(main())
`;
}
