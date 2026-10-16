export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface ReplyButton {
  text: string;
}

export interface BotCommand {
  id: string;
  command: string; // e.g. '/start'
  description: string;
  replyText: string;
  isAiHandler?: boolean;
  aiPrompt?: string;
  keyboardType: 'none' | 'inline' | 'reply';
  inlineButtons?: InlineButton[][];
  replyButtons?: ReplyButton[][];
}

export interface BotConfig {
  id: string;
  name: string;
  username: string;
  description: string;
  about: string;
  token: string;
  isVerified: boolean;
  verifiedInfo?: {
    id: number;
    first_name: string;
    username: string;
    can_join_groups?: boolean;
    can_read_all_group_messages?: boolean;
    supports_inline_queries?: boolean;
  };
  aiEnabled: boolean;
  aiPersona: string;
  commands: BotCommand[];
  webhookUrl?: string;
  webhookStatus?: 'not_set' | 'active' | 'error';
}

export interface SimulatedMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
  replyMarkup?: {
    inline_keyboard?: InlineButton[][];
    keyboard?: ReplyButton[][];
  };
  isAi?: boolean;
  status?: 'sending' | 'sent' | 'read';
}

export interface TelegramEventLog {
  id: string;
  timestamp: number;
  type: 'incoming_message' | 'callback_query' | 'bot_reply' | 'system_alert';
  fromUsername?: string;
  fromName?: string;
  chatId?: number | string;
  text?: string;
  data?: unknown;
}

export interface BotTemplate {
  id: string;
  title: string;
  category: string;
  tagline: string;
  description: string;
  iconName: string;
  config: BotConfig;
}
