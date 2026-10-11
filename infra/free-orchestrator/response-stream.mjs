// An observed provider response completed with whitespace and reasoning only.
// Preserve useful streams verbatim; an empty generation must fail visibly.
function usefulItem(item) {
  if (['function_call', 'custom_tool_call'].includes(item?.type)) {
    return typeof item.name === 'string' && !!item.name.trim() &&
      typeof (item.arguments ?? item.input) === 'string' && !!(item.arguments ?? item.input).trim();
  }
  return (item?.content ?? []).some(part => part.type === 'output_text' &&
    typeof part.text === 'string' && !!part.text.trim());
}

export async function* guardResponseStream(body) {
  const decoder = new TextDecoder();
  let buffer = '', useful = false;
  const frame = value => {
    const data = value.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).trimStart()).join('\n');
    if (!data || data === '[DONE]') return value;
    const event = JSON.parse(data);
    if (event.type === 'response.output_text.delta' && typeof event.delta === 'string' && event.delta.trim()) useful = true;
    if (event.type === 'response.output_item.done' && usefulItem(event.item)) useful = true;
    if (event.type === 'response.completed' && !useful && !(event.response?.output ?? []).some(usefulItem)) {
      return 'data: ' + JSON.stringify({ type: 'response.failed',
        response: { ...event.response, status: 'failed',
          error: { code: 'server_error', message: 'FCC returned no text or tool call; generation failed. No model fallback was applied.' } } });
    }
    return value;
  };
  for await (const chunk of body) {
    buffer += decoder.decode(chunk, { stream: true });
    buffer = buffer.replaceAll('\r\n', '\n');
    if (buffer.length > 4 * 1024 * 1024) throw new Error('FCC event exceeded stream limit');
    let end;
    while ((end = buffer.indexOf('\n\n')) >= 0) {
      yield frame(buffer.slice(0, end)) + '\n\n';
      buffer = buffer.slice(end + 2);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) yield frame(buffer) + '\n\n';
}
