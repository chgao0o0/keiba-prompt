export const KEYS = ['initial','revision'];
export function generatePrompt(template, race, budget) {
  return template.replaceAll('{{race}}', () => race.trim()).replaceAll('{{budget}}', () => String(budget));
}
export function formatTimeOffset(time, offset) {
  if (!/^\d{2}:\d{2}$/.test(time)) return '';
  const [h,m] = time.split(':').map(Number);
  if(h > 23 || m > 59) return '';
  const total = h*60+m-offset;
  const normalized = ((total%1440)+1440)%1440;
  return (total < 0 ? '前日 ' : '')+String(Math.floor(normalized/60)).padStart(2,'0')+':'+String(normalized%60).padStart(2,'0');
}
export function decodeText(bytes) {
  const data = new Uint8Array(bytes);
  if(data[0]===0xff && data[1]===0xfe) return new TextDecoder('utf-16le',{fatal:true}).decode(data);
  if(data[0]===0xfe && data[1]===0xff) return new TextDecoder('utf-16be',{fatal:true}).decode(data);
  try { return new TextDecoder('utf-8',{fatal:true}).decode(data); }
  catch { return new TextDecoder('shift_jis',{fatal:true}).decode(data); }
}
