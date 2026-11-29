import OpenAI from "openai";
import "dotenv/config";

let client;

// Клиент создаётся при первом запросе, а не при импорте модуля.
// Так тесты могут импортировать этот файл без ключа API.
function getClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is missing");
  }
  client ??= new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

// Превращает ответ Responses API в простой объект.
// Отдельная функция без сети, чтобы её можно было тестировать.
export function parseResponse(response) {
  const output = Array.isArray(response?.output) ? response.output : [];
  const toolCalls = output
    .filter((item) => item.type === "function_call")
    .map((item) => ({
      id: item.call_id,
      name: item.name,
      arguments: item.arguments, // JSON-строка, проверяет её диспетчер
    }));
  return {
    text: response?.output_text ?? "",
    toolCalls,
    output, // исходные элементы ответа, нужны, чтобы продолжить диалог
  };
}

export async function complete(messages, tools = []) {
  const model = process.env.MODEL_NAME;
  if (!model) {
    throw new Error("MODEL_NAME is missing");
  }

  const params = { model, input: messages };
  if (tools.length > 0) {
    params.tools = tools;
  }

  const response = await getClient().responses.create(params);
  return parseResponse(response);
}