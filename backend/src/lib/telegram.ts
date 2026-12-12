import { ExternalServiceError } from '../errors/app.error';

/** The subset of the Telegram Bot API the backend uses. */

export interface InlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface SendOptions {
  /** Rows of inline buttons under the message. */
  buttons?: InlineButton[][];
}

export interface TelegramClient {
  sendMessage(chatId: string, html: string, options?: SendOptions): Promise<void>;
  editMessage(chatId: string, messageId: number, html: string, options?: SendOptions): Promise<void>;
  answerCallback(callbackQueryId: string, text?: string): Promise<void>;
  setWebhook(url: string, secretToken: string): Promise<void>;
  /** The command menu Telegram shows next to the message box. */
  setCommands(commands: { command: string; description: string }[]): Promise<void>;
  /** Downloads a file the user sent (voice note, photo). Bots can fetch files up to 20 MB. */
  downloadFile(fileId: string): Promise<Uint8Array>;
}

interface TelegramResponse<T = unknown> {
  ok: boolean;
  description?: string;
  result?: T;
}

export const DEFAULT_TELEGRAM_API_BASE = 'https://api.telegram.org';

/** `apiBase` is only changed in tests (a local fake of the Telegram API). */
export const createTelegramClient = (
  token: string,
  {
    apiBase = DEFAULT_TELEGRAM_API_BASE,
    fetchImpl = fetch,
  }: { apiBase?: string; fetchImpl?: typeof fetch } = {},
): TelegramClient => {
  const call = async <T = unknown>(method: string, body: Record<string, unknown>): Promise<T | undefined> => {
    const response = await fetchImpl(`${apiBase}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const result = (await response.json().catch(() => ({ ok: false }))) as TelegramResponse<T>;
    if (!response.ok || !result.ok) {
      throw new ExternalServiceError(
        'telegram',
        `Telegram ${method} failed: ${result.description ?? response.status}`,
      );
    }
    return result.result;
  };
  const send = async (method: string, body: Record<string, unknown>): Promise<void> => {
    await call(method, body);
  };
  const markup = (options?: SendOptions) =>
    options?.buttons ? { reply_markup: { inline_keyboard: options.buttons } } : {};

  return {
    sendMessage: (chatId, html, options) =>
      send('sendMessage', {
        chat_id: chatId,
        text: html,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        ...markup(options),
      }),
    editMessage: (chatId, messageId, html, options) =>
      send('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text: html,
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        ...markup(options),
      }),
    answerCallback: (callbackQueryId, text) =>
      send('answerCallbackQuery', { callback_query_id: callbackQueryId, ...(text ? { text } : {}) }),
    setWebhook: (url, secretToken) =>
      send('setWebhook', {
        url,
        secret_token: secretToken,
        allowed_updates: ['message', 'callback_query'],
        drop_pending_updates: true,
      }),
    setCommands: (commands) => send('setMyCommands', { commands }),
    downloadFile: async (fileId) => {
      const file = await call<{ file_path?: string }>('getFile', { file_id: fileId });
      if (!file?.file_path) throw new ExternalServiceError('telegram', 'Telegram getFile returned no path');
      const response = await fetchImpl(`${apiBase}/file/bot${token}/${file.file_path}`);
      if (!response.ok)
        throw new ExternalServiceError('telegram', `Telegram file download failed: ${response.status}`);
      return new Uint8Array(await response.arrayBuffer());
    },
  };
};
