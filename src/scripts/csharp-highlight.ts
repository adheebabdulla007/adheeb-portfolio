// Minimal C# syntax highlighter for one line of code, using Visual Studio's dark-theme roles.
// Returns HTML with escaped text wrapped in <b class="…"> spans.

const KEYWORDS = new Set([
  'abstract', 'as', 'async', 'await', 'base', 'bool', 'class', 'const', 'decimal', 'default', 'int', 'interface',
  'internal', 'is', 'namespace', 'new', 'null', 'object', 'out', 'override', 'private', 'protected', 'public',
  'readonly', 'record', 'ref', 'sealed', 'static', 'string', 'this', 'true', 'false', 'using', 'var', 'void', 'in',
]);
const CONTROL = new Set(['break', 'case', 'catch', 'continue', 'do', 'else', 'finally', 'for', 'foreach', 'if', 'return', 'switch', 'throw', 'try', 'while', 'yield']);

const TOKEN = /(\/\/.*$)|(\$?"(?:[^"\\]|\\.)*")|(\b\d+(?:\.\d+)?m?\b)|([A-Za-z_][A-Za-z0-9_]*)|(\s+)|(.)/g;

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (cls: string, s: string) => `<b class="${cls}">${esc(s)}</b>`;

export function highlight(line: string): string {
  let out = '';
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(line))) {
    const [all, comment, str, num, word] = m;
    if (comment) out += span('cm', comment);
    else if (str) out += span('st', str);
    else if (num) out += span('nu', num);
    else if (word) {
      const next = line.slice(TOKEN.lastIndex).trimStart()[0];
      if (CONTROL.has(word)) out += span('kc', word);
      else if (KEYWORDS.has(word)) out += span('kw', word);
      else if (next === '(' || (next === '<' && word.endsWith('Async'))) out += span('me', word);
      else if (/^[A-Z]/.test(word)) out += span('ty', word);
      else out += esc(word);
    } else out += esc(all);
  }
  return out;
}
